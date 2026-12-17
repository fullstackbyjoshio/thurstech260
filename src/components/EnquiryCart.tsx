import { useEffect, useRef, useState } from "react";
import ShoppingCart from "lucide-react/dist/esm/icons/shopping-cart";
import X from "lucide-react/dist/esm/icons/x";
import Trash2 from "lucide-react/dist/esm/icons/trash-2";
import { useCart, hydrateCart, openCart, closeCart, setQty, removeItem, ensureIdempotencyKey, completeCheckout, getLastEnquiry, clearLastEnquiry, type LastEnquiry } from "../lib/cart-store";
import { enquirySchema, NIGERIAN_STATES } from "@shared/enquiry-schema";
import { fetchWithRetry } from "../lib/http";
import { SITE, waLink } from "../config/site";
import Flow from "./ui/Flow";

declare global { interface Window { turnstile?: { render: (el: HTMLElement, o: Record<string, unknown>) => string; reset: (id?: string) => void } } }
type Step = "cart" | "form" | "done";
const ngn = (n: number) => `₦${new Intl.NumberFormat("en-NG").format(n)}`;
const FN_URL = `${import.meta.env.PUBLIC_SUPABASE_URL}/functions/v1/submit-enquiry`;
const SITEKEY = import.meta.env.PUBLIC_TURNSTILE_SITE_KEY as string | undefined;

async function copyText(t: string) {
  try { await navigator.clipboard.writeText(t); return true; } catch { return false; }
}

export default function EnquiryCart() {
  const cart = useCart();
  const [step, setStep] = useState<Step>("cart");
  const [last, setLast] = useState<LastEnquiry | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [whatsAppFallbackMessage, setWhatsAppFallbackMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [token, setToken] = useState("");
  const tsRef = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string>();
  const dialogRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => { hydrateCart(); setLast(getLastEnquiry()); }, []);
  useEffect(() => { if (cart.open) { if (!cart.items.length && getLastEnquiry()) { setLast(getLastEnquiry()); setStep("done"); } dialogRef.current?.focus(); } }, [cart.open]);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && closeCart(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, []);

  // Turnstile (explicit render, loaded only when the form step opens)
  useEffect(() => {
    if (step !== "form" || !SITEKEY) return;
    const render = () => { if (tsRef.current && window.turnstile && !widgetId.current) widgetId.current = window.turnstile.render(tsRef.current, { sitekey: SITEKEY, callback: (t: string) => setToken(t), "expired-callback": () => setToken(""), "error-callback": () => setToken("") }); };
    if (window.turnstile) render();
    else if (!document.getElementById("cf-ts")) { const s = document.createElement("script"); s.id = "cf-ts"; s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"; s.async = true; s.onload = render; document.head.appendChild(s); }
    else document.getElementById("cf-ts")!.addEventListener("load", render);
    return () => { widgetId.current = undefined; };
  }, [step]);

  const count = cart.items.reduce((s, i) => s + i.quantity, 0);
  const priced = cart.items.filter((i) => i.price !== null);
  const quoted = cart.items.filter((i) => i.price === null);
  const subtotal = priced.reduce((s, i) => s + (i.price as number) * i.quantity, 0);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setFormError(""); setWhatsAppFallbackMessage("");
    const f = new FormData(e.currentTarget);
    const payload = {
      idempotency_key: ensureIdempotencyKey(), turnstile_token: token || "missing",
      customer_name: String(f.get("customer_name") ?? ""), phone: String(f.get("phone") ?? ""), email: String(f.get("email") ?? ""),
      state: String(f.get("state") ?? ""), city: String(f.get("city") ?? ""), notes: String(f.get("notes") ?? ""),
      consent: f.get("consent") === "on",
      items: cart.items.map((i) => ({ product_id: i.id, quantity: i.quantity })), // ids + quantities ONLY. Prices come from the server.
    };
    const whatsAppMessage = [
      "Hello THURSTECH, I could not submit my enquiry online.",
      `Name: ${payload.customer_name}`,
      `Phone: ${payload.phone}`,
      `Location: ${payload.city}, ${payload.state}`,
      ...cart.items.map((item) => `${item.name} (${item.sku}) x${item.quantity}`),
    ].join("\n");
    const parsed = enquirySchema.safeParse(payload);
    if (!parsed.success) {
      const m: Record<string, string> = {}; parsed.error.issues.forEach((i) => { const k = String(i.path[0] ?? "form"); m[k] ||= i.message; });
      setErrors(m); if (m.form) setFormError(m.form); return;
    }
    if (!token) { setErrors({ turnstile: "Please complete the verification below." }); return; }
    setErrors({}); setBusy(true);
    try {
      const res = await fetchWithRetry(FN_URL, { method: "POST", headers: { "content-type": "application/json", apikey: import.meta.env.PUBLIC_SUPABASE_ANON_KEY }, body: JSON.stringify(parsed.data) });
      const body = await res.json().catch(() => null);
      if (res.ok && body?.ok) {
        const reference = body.reference as string;
        const message = typeof body.message === "string"
          ? body.message
          : `Hello THURSTECH, I am following up on enquiry ${reference}.`;
        const l = { reference, message };
        completeCheckout(l); setLast(l); setStep("done"); return;
      }
      setFormError(body?.message ?? "We could not save your enquiry. Please try again.");
      if (res.status === 503) setWhatsAppFallbackMessage(whatsAppMessage);
      if (body?.error === "turnstile_failed") { setToken(""); window.turnstile?.reset(widgetId.current); }
    } catch (error) {
      if (error instanceof Error && error.message === "HTTP 503") {
        setFormError("Service temporarily unavailable. Please continue on WhatsApp.");
        setWhatsAppFallbackMessage(whatsAppMessage);
      } else {
        setFormError("Network is unstable. Your items are saved on this device. Tap Send again when the signal improves.");
      }
    }
    finally { setBusy(false); }
  }

  const err = (k: string) => errors[k] && <p role="alert" className="mt-1 text-sm font-bold text-red-700">{errors[k]}</p>;

  return (
    <>
      <button type="button" className="btn btn-outline relative px-3" style={{ minWidth: 90 }} onClick={() => { setStep(cart.items.length ? "cart" : getLastEnquiry() ? "done" : "cart"); openCart(); }} aria-label={`Open enquiry cart, ${count} items`}>
        <ShoppingCart size={20} aria-hidden /><span className="hidden sm:inline">Enquiry</span>
        <span className="ml-1 min-w-[1.5rem] rounded-full bg-accent px-1.5 text-center text-sm font-bold text-navy">{count}</span>
      </button>

      <div className={`fixed inset-0 z-50 overflow-x-clip ${cart.open ? "" : "pointer-events-none"}`} aria-hidden={!cart.open}>
        <div className={`absolute inset-0 bg-navy/60 transition-opacity duration-200 ${cart.open ? "opacity-100" : "opacity-0"}`} onClick={closeCart} />
        <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Enquiry cart"
          className={`absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-white shadow-xl outline-none transition-transform duration-200 ${cart.open ? "translate-x-0" : "translate-x-full"}`}>
          <div className="flex items-center justify-between border-b border-slate-200 p-4">
            <h2 className="text-xl">{step === "done" ? "Enquiry saved" : step === "form" ? "Your details" : "Your enquiry"}</h2>
            <button type="button" className="btn px-0" onClick={closeCart} aria-label="Close"><X aria-hidden /></button>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            {step === "cart" && (cart.items.length === 0 ? <p>Your enquiry is empty. Browse products and tap “Add to enquiry”.</p> : (
              <>
                <ul className="space-y-4">
                  {cart.items.map((i) => (
                    <li key={i.id} className="rounded-lg border border-slate-200 p-3">
                      <div className="flex justify-between gap-2"><div><p className="font-bold text-navy">{i.name}</p><p className="text-sm text-slate-600">{i.sku}</p></div>
                        <button type="button" className="btn px-0 text-red-700" onClick={() => removeItem(i.id)} aria-label={`Remove ${i.name}`}><Trash2 size={18} aria-hidden /></button></div>
                      <div className="mt-2 flex items-center justify-between">
                        <label className="flex items-center gap-2 text-sm">Qty
                          <input className="field !w-20" type="number" inputMode="numeric" min={1} max={500} value={i.quantity} onChange={(e) => setQty(i.id, Number(e.target.value))} /></label>
                        <p className="font-bold">{i.price !== null ? ngn(i.price * i.quantity) : "Request quotation"}</p>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 rounded-lg bg-sky p-3 text-sm">
                  {priced.length > 0 && <p className="font-bold text-navy">Estimated subtotal ({priced.length} priced): {ngn(subtotal)}</p>}
                  {quoted.length > 0 && <p>{quoted.length} item(s) need a quotation.</p>}
                  <p className="mt-1">Estimate only. THURSTECH confirms stock, final price and delivery.</p>
                </div>
              </>
            ))}

            {step === "form" && (
              <form ref={formRef} id="enquiry-form" onSubmit={submit} className="space-y-4" noValidate>
                <div><label className="label" htmlFor="customer_name">Full name</label><input id="customer_name" name="customer_name" className="field" autoComplete="name" required />{err("customer_name")}</div>
                <div><label className="label" htmlFor="phone">Phone (WhatsApp)</label><input id="phone" name="phone" className="field" type="tel" inputMode="tel" autoComplete="tel" placeholder="0803 000 0000" required />{err("phone")}</div>
                <div><label className="label" htmlFor="email">Email (optional)</label><input id="email" name="email" className="field" type="email" autoComplete="email" />{err("email")}</div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="label" htmlFor="state">State</label><select id="state" name="state" className="field" autoComplete="address-level1" defaultValue="" required><option value="" disabled>Select</option>{NIGERIAN_STATES.map((s) => <option key={s}>{s}</option>)}</select>{err("state")}</div>
                  <div><label className="label" htmlFor="city">City / town</label><input id="city" name="city" className="field" autoComplete="address-level2" required />{err("city")}</div>
                </div>
                <div><label className="label" htmlFor="notes">Notes (optional)</label><textarea id="notes" name="notes" className="field" rows={3} maxLength={500} /></div>
                <label className="flex items-start gap-3 text-sm">
                  <input type="checkbox" name="consent" className="mt-1 h-6 w-6 shrink-0" />
                  <span>I consent to THURSTECH processing my contact details to respond to this enquiry. <a href="/privacy-policy/" className="font-bold text-brand underline" target="_blank" rel="noopener">Privacy Policy</a></span>
                </label>{err("consent")}
                {SITEKEY ? <div ref={tsRef} /> : <p className="text-sm text-red-700">Set PUBLIC_TURNSTILE_SITE_KEY to enable verification.</p>}{err("turnstile")}
                {formError && (
                  <div>
                    <p role="alert" className="rounded-lg bg-red-50 p-3 font-bold text-red-800">{formError}</p>
                    {whatsAppFallbackMessage && (
                      <a
                        className="btn btn-outline mt-3 w-full"
                        href={waLink(whatsAppFallbackMessage)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Continue on WhatsApp
                      </a>
                    )}
                  </div>
                )}
              </form>
            )}

            {step === "done" && last && (
              <div className="space-y-4">
                <p>Your enquiry reference is <strong className="text-navy">{last.reference}</strong>. Tap below to send it to us on WhatsApp.</p>
                <a className="flow btn btn-primary w-full" href={waLink(last.message)} target="_blank" rel="noopener noreferrer"><Flow>Open WhatsApp</Flow></a>
                <button
                  type="button"
                  className="btn btn-outline w-full"
                  onClick={async () => {
                    const didCopy = await copyText(last.message);
                    setCopied(didCopy);
                    setCopyError(!didCopy);
                    if (didCopy) setTimeout(() => setCopied(false), 2000);
                  }}
                >
                  {copied ? "Copied ✓" : "Copy order summary"}
                </button>
                {copyError && <p role="alert" className="text-sm text-red-700">Copy failed. Select the order summary below and copy it manually.</p>}
                <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-lg bg-surface p-3 text-sm">{last.message}</pre>
                <p className="text-sm">Not on WhatsApp? Call <a className="font-bold text-brand underline" href={`tel:${SITE.phones[0].tel}`}>{SITE.phones[0].display}</a> and quote your reference.</p>
                <button type="button" className="btn btn-outline w-full" onClick={() => { clearLastEnquiry(); setLast(null); setStep("cart"); closeCart(); }}>Done</button>
              </div>
            )}
          </div>

          {step === "cart" && cart.items.length > 0 && <div className="border-t p-4"><button type="button" className="flow btn btn-primary w-full" onClick={() => { ensureIdempotencyKey(); setErrors({}); setFormError(""); setStep("form"); }}><Flow>Continue</Flow></button></div>}
          {step === "form" && <div className="flex gap-3 border-t p-4"><button type="button" className="btn btn-outline" onClick={() => setStep("cart")}>Back</button><button type="submit" form="enquiry-form" className="flow btn btn-primary flex-1" disabled={busy}><Flow>{busy ? "Sending…" : "Send enquiry"}</Flow></button></div>}
        </div>
      </div>
    </>
  );
}
