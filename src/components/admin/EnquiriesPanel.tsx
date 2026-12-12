import { useCallback, useEffect, useState } from "react";
import { adminClient } from "../../lib/supabase";
import { enquiryStatuses, relativeTime, type AdminEnquiry } from "./types";

const sb = adminClient();
const panelClass = (isDark: boolean) => isDark ? "border-[#1D4570] bg-[#0B2D50] text-[#B9CDE3]" : "border-slate-200 bg-white text-slate-700";

function isEnquiryStatus(value: string): value is AdminEnquiry["status"] {
  return enquiryStatuses.some((status) => status === value);
}

export default function EnquiriesPanel({ isDark, onNewCount }: { isDark: boolean; onNewCount: (count: number) => void }) {
  const [rows, setRows] = useState<AdminEnquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setMessage("");
    try {
      const [{ data, error }, { count, error: countError }] = await Promise.all([
        sb.from("enquiries")
          .select("id,reference_code,customer_name,phone_e164,state,city,notes,status,created_at,enquiry_items(id,name_snapshot,sku_snapshot,quantity,price_snapshot)")
          .order("created_at", { ascending: false })
          .limit(50)
          .overrideTypes<AdminEnquiry[], { merge: false }>(),
        sb.from("enquiries").select("id", { count: "exact", head: true }).eq("status", "new"),
      ]);

      if (error || countError) {
        setMessage(error?.message ?? countError?.message ?? "Could not load enquiries.");
        setLoading(false);
        return;
      }

      setRows(data ?? []);
      onNewCount(count ?? 0);
      setLoading(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load enquiries.");
      setLoading(false);
    }
  }, [onNewCount]);

  useEffect(() => { void load(); }, [load]);

  async function setStatus(id: string, status: AdminEnquiry["status"]) {
    setMessage("");
    try {
      const { error } = await sb.from("enquiries").update({ status }).eq("id", id);
      if (error) {
        setMessage(error.message);
        return;
      }
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update the enquiry status.");
    }
  }

  return (
    <section aria-label="Enquiries" className="space-y-3">
      {message && <p role="alert" className={`rounded-lg border p-3 font-semibold ${isDark ? "border-[#7F1D1D] bg-[#450A0A] text-[#FECACA]" : "border-red-200 bg-red-50 text-red-800"}`}>{message}</p>}
      {loading && Array.from({ length: 3 }, (_, index) => (
        <div key={index} className={`h-28 animate-pulse rounded-xl border p-4 ${panelClass(isDark)}`} aria-hidden="true" />
      ))}
      {!loading && rows.length === 0 && <p className={`rounded-xl border p-5 ${panelClass(isDark)}`}>No enquiries yet.</p>}
      {!loading && rows.map((enquiry) => (
        <details key={enquiry.id} className={`rounded-xl border p-4 shadow-sm ${panelClass(isDark)}`}>
          <summary className={`flex min-h-[48px] cursor-pointer list-none flex-wrap items-center justify-between gap-2 font-semibold ${isDark ? "text-white" : "text-navy"}`}>
            <span className="min-w-0 break-words">{enquiry.reference_code} · {enquiry.customer_name}</span>
            <span className="flex items-center gap-2 text-sm">
              <span className="rounded-full bg-sky px-2.5 py-1 text-brand">{enquiry.status}</span>
              <time dateTime={enquiry.created_at} className={`font-normal ${isDark ? "text-[#B9CDE3]" : "text-slate-500"}`}>{relativeTime(enquiry.created_at)}</time>
            </span>
          </summary>
          <div className={`mt-3 space-y-3 border-t pt-3 ${isDark ? "border-[#1D4570]" : "border-slate-100"}`}>
            <p className={`break-words text-sm ${isDark ? "text-[#B9CDE3]" : "text-slate-700"}`}>
              <a className="font-semibold text-brand underline" href={`tel:${enquiry.phone_e164}`}>{enquiry.phone_e164}</a>
              {" · "}{enquiry.city}, {enquiry.state}
            </p>
            {enquiry.notes && <p className={`whitespace-pre-wrap break-words text-sm ${isDark ? "text-[#B9CDE3]" : "text-slate-700"}`}>Notes: {enquiry.notes}</p>}
            <ul className={`space-y-2 text-sm ${isDark ? "text-[#B9CDE3]" : "text-slate-700"}`}>
              {enquiry.enquiry_items.map((item) => (
                <li key={item.id} className="break-words">
                  {item.name_snapshot} ({item.sku_snapshot}) × {item.quantity} — {item.price_snapshot === null ? "Quote" : `₦${Number(item.price_snapshot).toLocaleString("en-NG")}`}
                </li>
              ))}
            </ul>
            <div className="max-w-xs">
              <label className="label" htmlFor={`enquiry-status-${enquiry.id}`}>Status</label>
              <select
                id={`enquiry-status-${enquiry.id}`}
                className={`field ${isDark ? "!border-[#1D4570] !bg-[#071E36] !text-white" : ""}`}
                value={enquiry.status}
                onChange={(event) => {
                  const status = event.currentTarget.value;
                  if (isEnquiryStatus(status)) void setStatus(enquiry.id, status);
                }}
              >
                {enquiryStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
              </select>
            </div>
          </div>
        </details>
      ))}
    </section>
  );
}
