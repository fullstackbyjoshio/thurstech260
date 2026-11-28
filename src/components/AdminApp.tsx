// Admin dashboard island (client:only). Foundation: login + TOTP MFA, inventory (stock RPC), enquiry status.
// Next steps: product/brand/category CRUD forms, image upload (see lib/image-resize.ts), requests screen, staff management.
import { useEffect, useState, useCallback } from "react";
import { adminClient } from "../lib/supabase";

const sb = adminClient();
const STATUSES = ["new", "contacted", "quoted", "won", "closed"] as const;
type Gate = "loading" | "login" | "mfa-enroll" | "mfa-verify" | "denied" | "ready";

function Inventory() {
  const [rows, setRows] = useState<any[]>([]); const [msg, setMsg] = useState("");
  const load = useCallback(async () => { const { data, error } = await sb.from("products").select("id,sku,name,stock_qty,reorder_level,is_active").order("name").limit(200); if (error) setMsg(error.message); setRows(data ?? []); }, []);
  useEffect(() => { void load(); }, [load]);
  async function adjust(e: React.FormEvent<HTMLFormElement>, id: string) {
    e.preventDefault(); const f = new FormData(e.currentTarget); setMsg("");
    const { error } = await sb.rpc("adjust_product_stock", { p_product_id: id, p_delta: Number(f.get("delta")), p_reason: String(f.get("reason")) });
    if (error) setMsg(error.message); else { e.currentTarget.reset(); void load(); }
  }
  return (<div className="space-y-3">{msg && <p role="alert" className="font-bold text-red-700">{msg}</p>}
    {rows.map((p) => (<form key={p.id} onSubmit={(e) => adjust(e, p.id)} className="rounded-lg border border-slate-300 p-3">
      <p className="font-bold text-navy">{p.name} <span className="text-sm font-normal text-slate-600">{p.sku}</span></p>
      <p>In stock: <strong>{p.stock_qty}</strong> (reorder at {p.reorder_level}){!p.is_active && " · archived"}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <input name="delta" type="number" step={1} required className="field !w-24" placeholder="+/- qty" aria-label="Quantity change" />
        <input name="reason" required minLength={3} className="field min-w-0 flex-1" placeholder="Reason (e.g. delivery received)" aria-label="Reason" />
        <button className="btn btn-brand">Apply</button></div></form>))}</div>);
}

function Enquiries() {
  const [rows, setRows] = useState<any[]>([]); const [msg, setMsg] = useState("");
  const load = useCallback(async () => { const { data, error } = await sb.from("enquiries").select("id,reference_code,customer_name,phone_e164,state,city,notes,status,created_at,enquiry_items(name_snapshot,sku_snapshot,quantity,price_snapshot)").order("created_at", { ascending: false }).limit(50); if (error) setMsg(error.message); setRows(data ?? []); }, []);
  useEffect(() => { void load(); }, [load]);
  async function setStatus(id: string, status: string) { const { error } = await sb.from("enquiries").update({ status }).eq("id", id); if (error) setMsg(error.message); else void load(); }
  return (<div className="space-y-3">{msg && <p role="alert" className="font-bold text-red-700">{msg}</p>}{rows.length === 0 && <p>No enquiries yet.</p>}
    {rows.map((e) => (<details key={e.id} className="rounded-lg border border-slate-300 p-3">
      <summary className="min-h-[44px] cursor-pointer font-bold text-navy">{e.reference_code} · {e.customer_name} · {e.status}</summary>
      <p className="mt-2"><a className="font-bold text-brand underline" href={`tel:${e.phone_e164}`}>{e.phone_e164}</a> · {e.city}, {e.state}</p>
      {e.notes && <p className="text-sm">Notes: {e.notes}</p>}
      <ul className="my-2 list-disc pl-5 text-sm">{e.enquiry_items.map((i: any, k: number) => <li key={k}>{i.name_snapshot} ({i.sku_snapshot}) × {i.quantity} — {i.price_snapshot === null ? "quote" : `₦${Number(i.price_snapshot).toLocaleString("en-NG")}`}</li>)}</ul>
      <label className="label" htmlFor={`s-${e.id}`}>Status</label>
      <select id={`s-${e.id}`} className="field" value={e.status} onChange={(ev) => setStatus(e.id, ev.target.value)}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></details>))}</div>);
}

export default function AdminApp() {
  const [gate, setGate] = useState<Gate>("loading"); const [name, setName] = useState(""); const [err, setErr] = useState("");
  const [tab, setTab] = useState<"inventory" | "enquiries">("inventory");
  const [qr, setQr] = useState(""); const [secret, setSecret] = useState(""); const [factorId, setFactorId] = useState("");

  const evaluate = useCallback(async () => {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) return setGate("login");
    const { data: me } = await sb.from("staff").select("full_name,role,is_active").eq("user_id", session.user.id).maybeSingle();
    if (!me || !me.is_active) { await sb.auth.signOut(); setErr("This account is not an active staff account."); return setGate("denied"); }
    setName(me.full_name);
    if (me.role === "owner") {                       // MFA (TOTP) mandatory for owner (Blueprint H.2)
      const { data: aal } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal?.currentLevel !== "aal2") {
        const { data: f } = await sb.auth.mfa.listFactors(); const verified = f?.totp?.find((x) => x.status === "verified");
        if (verified) { setFactorId(verified.id); return setGate("mfa-verify"); }
        const { data: en, error } = await sb.auth.mfa.enroll({ factorType: "totp" });
        if (error || !en) { setErr(error?.message ?? "MFA enrol failed"); return setGate("denied"); }
        setFactorId(en.id); setQr(en.totp.qr_code); setSecret(en.totp.secret); return setGate("mfa-enroll");
      }
    }
    setGate("ready");
  }, []);
  useEffect(() => { void evaluate(); }, [evaluate]);

  async function login(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr(""); const f = new FormData(e.currentTarget);
    const { error } = await sb.auth.signInWithPassword({ email: String(f.get("email")), password: String(f.get("password")) });
    if (error) return setErr("Invalid email or password."); void evaluate();
  }
  async function verify(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr(""); const code = String(new FormData(e.currentTarget).get("code"));
    const { data: ch, error: ce } = await sb.auth.mfa.challenge({ factorId }); if (ce || !ch) return setErr(ce?.message ?? "Challenge failed");
    const { error } = await sb.auth.mfa.verify({ factorId, challengeId: ch.id, code }); if (error) return setErr("Wrong code. Try again."); void evaluate();
  }

  if (gate === "loading") return <p className="p-6">Loading…</p>;
  const shell = (c: React.ReactNode) => <div className="mx-auto max-w-md p-4"><h1 className="mb-4 text-2xl">THURSTECH Admin</h1>{err && <p role="alert" className="mb-3 font-bold text-red-700">{err}</p>}{c}</div>;
  if (gate === "login" || gate === "denied") return shell(<form onSubmit={login} className="space-y-4"><div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="username" className="field" required /></div><div><label className="label" htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="current-password" className="field" required minLength={12} /></div><button className="btn btn-brand w-full">Sign in</button></form>);
  if (gate === "mfa-enroll") return shell(<form onSubmit={verify} className="space-y-3"><p>Scan with an authenticator app (not SMS), then enter the 6-digit code.</p><img src={qr} alt="TOTP QR code" width={200} height={200} /><p className="break-all text-sm">Manual key: {secret}</p><input name="code" inputMode="numeric" pattern="[0-9]{6}" className="field" placeholder="123456" required /><button className="btn btn-brand w-full">Verify</button></form>);
  if (gate === "mfa-verify") return shell(<form onSubmit={verify} className="space-y-3"><p>Enter your authenticator code.</p><input name="code" inputMode="numeric" pattern="[0-9]{6}" className="field" required autoFocus /><button className="btn btn-brand w-full">Verify</button></form>);

  return (<div className="mx-auto max-w-3xl p-4">
    <div className="mb-4 flex items-center justify-between"><h1 className="text-2xl">Admin · {name}</h1><button className="btn btn-outline" onClick={async () => { await sb.auth.signOut(); setGate("login"); }}>Sign out</button></div>
    <div role="tablist" className="mb-4 flex gap-2">{(["inventory", "enquiries"] as const).map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`btn flex-1 ${tab === t ? "btn-brand" : "btn-outline"}`}>{t === "inventory" ? "Inventory" : "Enquiries"}</button>)}</div>
    {tab === "inventory" ? <Inventory /> : <Enquiries />}</div>);
}
