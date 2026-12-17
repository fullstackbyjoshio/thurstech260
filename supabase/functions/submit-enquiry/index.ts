// submit-enquiry — the ONLY public write path. Deploy with: supabase functions deploy submit-enquiry --no-verify-jwt
// Order note: the idempotency lookup runs BEFORE Turnstile so a retry after a 3G timeout (token already consumed)
// returns the original record instead of failing verification. UUIDv4 keys are unguessable.
import { createClient } from "@supabase/supabase-js";
import { enquirySchema } from "../_shared/enquiry-schema.ts";

const MAX_BODY = 16 * 1024;
const ALLOWED = (Deno.env.get("ALLOWED_ORIGINS") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

const ngn = (n: number) => `₦${new Intl.NumberFormat("en-NG").format(n)}`;
async function sha256(s: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

type Row = { reference_code: string; customer_name: string; phone_e164: string; city: string; state: string; notes: string | null };
type Item = { sku_snapshot: string; name_snapshot: string; quantity: number; price_snapshot: number | null };

/** WhatsApp text, capped at 1,200 chars (Blueprint E.1). Priced and quotation items are separated. */
function buildMessage(e: Row, items: Item[]): string {
  const priced = items.filter((i) => i.price_snapshot !== null);
  const quote = items.filter((i) => i.price_snapshot === null);
  const subtotal = priced.reduce((s, i) => s + Number(i.price_snapshot) * i.quantity, 0);
  const compact = items.length > 8;
  const line = (i: Item, n: number) =>
    i.price_snapshot !== null
      ? `${n}. ${i.name_snapshot} (${i.sku_snapshot}) x${i.quantity} - ${ngn(Number(i.price_snapshot))} each = ${ngn(Number(i.price_snapshot) * i.quantity)}`
      : `${n}. ${i.name_snapshot} (${i.sku_snapshot}) x${i.quantity} - Request quotation`;
  const head = [`THURSTECH ENQUIRY ${e.reference_code}`, `Name: ${e.customer_name}`, `Phone: ${e.phone_e164}`, `Location: ${e.city}, ${e.state}`];
  const body: string[] = [];
  if (compact) {
    [...items].slice(0, 5).forEach((i, k) => body.push(line(i, k + 1)));
    body.push(`...and ${items.length - 5} more items (full list under ${e.reference_code} in our admin)`);
  } else {
    if (priced.length) { body.push("PRICED ITEMS:"); priced.forEach((i, k) => body.push(line(i, k + 1))); }
    if (quote.length) { body.push("QUOTATION ITEMS:"); quote.forEach((i, k) => body.push(line(i, k + 1))); }
  }
  body.push(`Total items: ${items.length}`);
  if (priced.length) body.push(`Estimated subtotal (priced items only): ${ngn(subtotal)}`);
  const foot = ["Estimate only. THURSTECH will confirm stock, final price and delivery."];
  const notes = e.notes ? [`Notes: ${e.notes}`] : [];
  let msg = [...head, ...body, ...notes, ...foot].join("\n");
  if (msg.length > 1200) msg = [...head, ...body, ...foot].join("\n");
  return msg.length > 1200 ? msg.slice(0, 1190) + "…" : msg;
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  const ok = !!origin && ALLOWED.includes(origin);
  const cors: Record<string, string> = ok
    ? { "access-control-allow-origin": origin!, vary: "Origin", "access-control-allow-methods": "POST, OPTIONS",
        "access-control-allow-headers": "content-type, apikey, authorization, x-client-info", "access-control-max-age": "600" }
    : {};
  const json = (status: number, body: unknown, extra: Record<string, string> = {}) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...cors, ...extra } });
  const fail = (status: number, error: string, message: string, extra?: Record<string, string>) => json(status, { ok: false, error, message }, extra);

  if (!ok) return fail(403, "forbidden_origin", "Request not allowed.");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return fail(405, "method_not_allowed", "Method not allowed.");

  try {
    const raw = await req.text();
    if (raw.length > MAX_BODY) return fail(413, "payload_too_large", "Request too large.");
    let parsedJson: unknown;
    try { parsedJson = JSON.parse(raw); } catch { return fail(400, "bad_json", "Invalid request."); }
    const parsed = enquirySchema.safeParse(parsedJson);
    if (!parsed.success) return fail(422, "validation_failed", parsed.error.issues[0]?.message ?? "Invalid details.");
    const d = parsed.data;

    // 1) Idempotency: return the original enquiry if this key was already stored
    const existing = await sb.from("enquiries").select("id,reference_code").eq("idempotency_key", d.idempotency_key).maybeSingle();
    if (existing.error) throw existing.error;
    if (existing.data) {
      return json(200, { ok: true, reference: existing.data.reference_code });
    }
    let enquiryId: string | null = existing.data?.id ?? null;

    if (!enquiryId) {
      // 2) Turnstile (server-side)
      const secret = Deno.env.get("TURNSTILE_SECRET_KEY");
      if (!secret) return fail(500, "server_misconfigured", "Service temporarily unavailable.");
      const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
      const tf = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
        method: "POST", signal: AbortSignal.timeout(6000),
        body: new URLSearchParams({ secret, response: d.turnstile_token, remoteip: ip }),
      });
      const tfJson = await tf.json().catch(() => ({ success: false }));
      if (!tfJson.success) return fail(403, "turnstile_failed", "Verification failed. Please try again.");

      // 3) Rate limit: 5 submissions / IP / 15 min
      const ipHash = await sha256(`${ip}:${Deno.env.get("IP_HASH_SALT") ?? ""}`);
      const since = new Date(Date.now() - 15 * 60 * 1000).toISOString();
      const { count, error: rateLimitError } = await sb.from("enquiries").select("id", { count: "exact", head: true }).eq("client_ip_hash", ipHash).gte("created_at", since);
      if (rateLimitError) {
        console.error("submit-enquiry rate-limit query failed", rateLimitError);
        return fail(503, "temporarily_unavailable", "Service temporarily unavailable.");
      }
      if ((count ?? 0) >= 5) return fail(429, "rate_limited", "Too many enquiries. Please wait a few minutes or call us.", { "retry-after": "900" });

      // 4) Authoritative product data. Client prices are never read (schema is strict and has no price field).
      const qty = new Map<string, number>();
      for (const i of d.items) qty.set(i.product_id, Math.min(500, (qty.get(i.product_id) ?? 0) + i.quantity));
      const { data: prods, error: pe } = await sb.from("products")
        .select("id,sku,name,pricing_type,price,is_active,availability_mode").in("id", [...qty.keys()]);
      if (pe) throw pe;
      const bad = [...qty.keys()].filter((id) => { const p = prods?.find((x) => x.id === id); return !p || !p.is_active || p.availability_mode === "discontinued"; });
      if (bad.length) {
        const names = bad.map((id) => prods?.find((x) => x.id === id)?.name).filter(Boolean).join(", ");
        return fail(422, "product_unavailable", names ? `No longer available: ${names}. Please remove it and retry.` : "Some items are no longer available.");
      }
      const items = (prods ?? []).map((p) => ({
        product_id: p.id, sku: p.sku, name: p.name, quantity: qty.get(p.id)!,
        unit_price: p.pricing_type === "fixed_price" && p.price !== null ? Number(p.price) : null,
      }));

      // 5) Insert atomically (retry on the rare reference collision)
      for (let attempt = 0; attempt < 3 && !enquiryId; attempt++) {
        const { data: ref } = await sb.rpc("gen_reference_code", { p_prefix: "TT" });
        const { data, error } = await sb.rpc("create_enquiry", {
          p_idempotency_key: d.idempotency_key, p_reference: ref, p_customer_name: d.customer_name, p_phone: d.phone,
          p_email: d.email ?? "", p_state: d.state, p_city: d.city, p_notes: d.notes ?? "", p_ip_hash: ipHash, p_items: items,
        });
        if (!error) enquiryId = data as string;
        else if (error.code !== "23505") throw error;
      }
      if (!enquiryId) throw new Error("reference generation failed");
    }

    const { data: row } = await sb.from("enquiries")
      .select("reference_code,customer_name,phone_e164,city,state,notes,enquiry_items(sku_snapshot,name_snapshot,quantity,price_snapshot)")
      .eq("id", enquiryId).single();
    if (!row) throw new Error("enquiry vanished");
    const items = (row.enquiry_items ?? []) as Item[];
    return json(200, { ok: true, reference: row.reference_code, message: buildMessage(row as unknown as Row, items) });
  } catch (err) {
    console.error("submit-enquiry error", err instanceof Error ? err.message : err); // never echo internals
    return fail(500, "server_error", "We could not save your enquiry. Please try again.");
  }
});
