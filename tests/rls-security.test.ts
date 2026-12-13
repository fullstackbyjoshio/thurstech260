// Run against LOCAL Supabase after `supabase start && supabase db reset`:  npm run test:rls
// Needs SUPABASE_URL and SUPABASE_ANON_KEY in the environment (see .env.example).
import { describe, it, expect } from "vitest";
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
const key = process.env.SUPABASE_ANON_KEY ?? "";
const anon = createClient(url, key, { auth: { persistSession: false } });
const ZERO = "00000000-0000-0000-0000-000000000000";
const denied = (r: { data: unknown; error: unknown }) =>
  r.error !== null || (Array.isArray(r.data) && r.data.length === 0);

describe("anon role cannot reach private data", () => {
  for (const table of ["staff", "enquiries", "enquiry_items", "requests", "stock_movements", "audit_log"]) {
    it(`cannot read ${table}`, async () => expect(denied(await anon.from(table).select("*").limit(5))).toBe(true));
  }
});

describe("anon cannot write", () => {
  it("cannot insert into enquiries directly", async () => {
    const r = await anon.from("enquiries").insert({
      reference_code: "TT-HACK", idempotency_key: crypto.randomUUID(), customer_name: "x", phone_e164: "+2348000000000",
      state: "Lagos", city: "x", consent_recorded_at: new Date().toISOString(),
    });
    expect(r.error).not.toBeNull();
  });
  for (const table of ["enquiry_items", "requests", "stock_movements", "audit_log", "staff"]) {
    it(`cannot insert into ${table}`, async () => expect((await anon.from(table).insert({ id: ZERO })).error).not.toBeNull());
  }
  it("cannot update or delete products", async () => {
    const u = await anon.from("products").update({ name: "hacked" }).neq("id", ZERO).select();
    const d = await anon.from("products").delete().neq("id", ZERO).select();
    expect(denied(u)).toBe(true);
    expect(denied(d)).toBe(true);
  });
  it("cannot call staff/server RPCs", async () => {
    expect((await anon.rpc("adjust_product_stock", { p_product_id: ZERO, p_delta: 1, p_reason: "test" })).error).not.toBeNull();
    expect((await anon.rpc("gen_reference_code")).error).not.toBeNull();
    expect((await anon.rpc("anonymize_expired_pii")).error).not.toBeNull();
  });
});

describe("anon public reads are limited", () => {
  it("can read the safe catalogue view and version", async () => {
    const catalogue = await anon.from("catalogue_products").select("sku,name").limit(100);
    expect(catalogue.error).toBeNull();
    expect((catalogue.data ?? []).every((product) => !product.sku.startsWith("SAMPLE-"))).toBe(true);
    expect((await anon.from("catalogue_version").select("*").limit(1)).error).toBeNull();
  });
  it("cannot read an inventory table", async () => {
    expect((await anon.from("inventory").select("*").limit(5)).error).not.toBeNull();
  });
  it("only sees active products", async () => {
    const { data, error } = await anon.from("products").select("id,is_active");
    expect(error).toBeNull();
    expect((data ?? []).every((p) => p.is_active === true)).toBe(true);
  });
  it("only sees allow-listed site_settings", async () => {
    const { data } = await anon.from("site_settings").select("key,is_public");
    expect((data ?? []).every((s) => s.is_public === true)).toBe(true);
  });
});
