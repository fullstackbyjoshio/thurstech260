import { useEffect, useRef, useState } from "react";
import Flow from "../ui/Flow";

const SERVICES = ["AC installation", "AC repairs", "Maintenance", "Commercial & industrial HVAC"];
const PROPERTIES = ["Home", "Office or shop", "Factory or warehouse", "Other"];
const TIMING = ["As soon as possible", "This week", "This month", "Just asking"];
const STEPS = ["What do you need?", "Where is it for?", "When do you need it?", "How do we reach you?"];

const env = import.meta.env;

export default function QuoteDialog({ whatsapp }: { whatsapp: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(0);
  const [service, setService] = useState("");
  const [property, setProperty] = useState("");
  const [timing, setTiming] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [area, setArea] = useState("");
  const [trap, setTrap] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "failed">("idle");

  useEffect(() => {
    const open = (e: MouseEvent) => {
      const el = (e.target as Element).closest<HTMLElement>("[data-quote]");
      if (!el || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      const picked = el.dataset.quote ?? "";
      setService(picked);
      setProperty("");
      setTiming("");
      setStatus("idle");
      setStep(picked ? 1 : 0);
      ref.current?.showModal();
    };
    document.addEventListener("click", open);
    return () => document.removeEventListener("click", open);
  }, []);

  const ready = name.trim().length > 1 && phone.replace(/\D/g, "").length >= 10;
  const message = [
    "Hello THURSTECH, I would like a quote.",
    `Service: ${service}`,
    `For: ${property}`,
    `When: ${timing}`,
    `Name: ${name.trim()}`,
    `Phone: ${phone.trim()}`,
    area.trim() && `Area: ${area.trim()}`,
  ].filter(Boolean).join("\n");

  async function sendEmail() {
    if (trap || status === "sending" || status === "sent") return;
    setStatus("sending");
    try {
      const res = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
        method: "POST",
        keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          service_id: env.PUBLIC_EMAILJS_SERVICE_ID,
          template_id: env.PUBLIC_EMAILJS_TEMPLATE_ID,
          user_id: env.PUBLIC_EMAILJS_PUBLIC_KEY,
          template_params: { service, property, timing, name, phone, area, message },
        }),
      });
      setStatus(res.ok ? "sent" : "failed");
    } catch {
      setStatus("failed");
    }
  }

  const choices = (list: string[], value: string, set: (v: string) => void) => (
    <div className="grid gap-2">
      {list.map((item) => (
        <button
          key={item}
          type="button"
          aria-pressed={value === item}
          onClick={() => { set(item); setStep(step + 1); }}
          className={`min-h-12 rounded-lg border px-4 text-left font-medium transition-colors ${
            value === item ? "border-[#1557A6] bg-[#E9F2FC]" : "border-slate-200 hover:border-[#1557A6]"
          }`}
        >
          {item}
        </button>
      ))}
    </div>
  );

  const field = "min-h-12 w-full rounded-lg border border-slate-300 px-3 text-base";

  return (
    <dialog
      ref={ref}
      aria-labelledby="quote-title"
      className="m-0 mt-auto w-full max-w-full rounded-t-2xl p-0 text-[#0B2D50] backdrop:bg-[#0B2D50]/60 sm:m-auto sm:max-w-md sm:rounded-2xl"
    >
      <div className="flex gap-1 px-5 pt-5" aria-hidden="true">
        {STEPS.map((s, i) => (
          <span key={s} className={`h-1 flex-1 rounded-full ${i <= step ? "bg-accent" : "bg-slate-200"}`} />
        ))}
      </div>
      <div className="p-5">
        <h2 id="quote-title" className="mb-4 text-xl font-bold">{STEPS[step]}</h2>
        {step === 0 && choices(SERVICES, service, setService)}
        {step === 1 && choices(PROPERTIES, property, setProperty)}
        {step === 2 && choices(TIMING, timing, setTiming)}
        {step === 3 && (
          <div className="grid gap-3">
            <p className="rounded-lg bg-[#F4F6F9] p-3 text-sm">{service}, {property.toLowerCase()}, {timing.toLowerCase()}</p>
            <label className="text-sm font-medium">Your name
              <input className={field} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label className="text-sm font-medium">Phone number
              <input className={field} type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </label>
            <label className="text-sm font-medium">Area and state (optional)
              <input className={field} value={area} onChange={(e) => setArea(e.target.value)} />
            </label>
            <input className="hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" value={trap} onChange={(e) => setTrap(e.target.value)} />
            {ready ? (
              <a
                href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(message)}`}
                target="_blank"
                rel="noopener"
                onClick={sendEmail}
                className="flow grid min-h-12 place-items-center rounded-lg bg-accent font-bold text-[#0B2D50]"
              >
                <Flow>Send request</Flow>
              </a>
            ) : (
              <p className="text-sm text-slate-600">Enter your name and a phone number to send.</p>
            )}
            <p role="status" className="text-sm">
              {status === "sending" && "Sending your email request…"}
              {status === "sent" && "Request emailed. Press send in WhatsApp too."}
              {status === "failed" && "The email didn’t send. Please send the WhatsApp message so we get your request."}
            </p>
          </div>
        )}
        <div className="mt-4 flex justify-between text-sm font-semibold">
          <button type="button" className="min-h-11" onClick={() => setStep(step - 1)} hidden={step === 0}>Back</button>
          <button type="button" className="ml-auto min-h-11" onClick={() => ref.current?.close()}>
            {status === "sent" ? "Close" : "Cancel"}
          </button>
        </div>
      </div>
    </dialog>
  );
}
