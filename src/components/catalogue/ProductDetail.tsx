import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ChevronDown, ChevronLeft, Fan, MessageCircle } from 'lucide-react';
import type { Product, Spec } from '../../lib/catalogue/types';
import { submitEnquiry } from '../../lib/catalogue/data';
import { priceLabel, stockState, whatsappLink } from '../../lib/catalogue/format';
import Flow from '../ui/Flow';

declare global {
  interface Window {
    turnstile?: {
      render: (element: HTMLElement, options: Record<string, unknown>) => string;
      reset: (id?: string) => void;
    };
  }
}

const STATES = [
  'Abia','Adamawa','Akwa Ibom','Anambra','Bauchi','Bayelsa','Benue','Borno','Cross River','Delta','Ebonyi','Edo',
  'Ekiti','Enugu','FCT (Abuja)','Gombe','Imo','Jigawa','Kaduna','Kano','Katsina','Kebbi','Kogi','Kwara','Lagos',
  'Nasarawa','Niger','Ogun','Ondo','Osun','Oyo','Plateau','Rivers','Sokoto','Taraba','Yobe','Zamfara',
];

interface Props {
  product: Product;
  /** Where the product stood on the shelf, so it can travel into this view and back. */
  originRect: DOMRect | null;
  onClose: () => void;
}

const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** FLIP transform that places `el` exactly over `rect` (uniform scale, so the image never distorts). */
function flipFrom(el: HTMLElement, rect: DOMRect): string {
  const to = el.getBoundingClientRect();
  const s = Math.min(rect.width / to.width, rect.height / to.height);
  const dx = rect.left + rect.width / 2 - (to.left + to.width / 2);
  const dy = rect.top + rect.height / 2 - (to.top + to.height / 2);
  return `translate(${dx}px, ${dy}px) scale(${s})`;
}

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="block text-[13px]">
      <span className="mb-1 block font-medium">{label}</span>
      {children}
      {error && <span role="alert" className="mt-1 block text-[12px] text-[#b3261e]">{error}</span>}
    </label>
  );
}
const inputCls =
  'h-11 w-full rounded-xl border border-[var(--cat-line)] bg-white px-3.5 text-[15px] outline-none transition-[border-color,box-shadow] focus:border-[var(--cat-ink)] focus:shadow-[0_0_0_1px_var(--cat-ink)]';

function QuoteForm({ p }: { p: Product }) {
  const [state, setState] = useState<'idle' | 'sending' | 'ok' | 'error'>('idle');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [token, setToken] = useState('');
  const tsRef = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string>();
  const siteKey = import.meta.env.PUBLIC_TURNSTILE_SITE_KEY as string | undefined;

  useEffect(() => {
    if (!siteKey) return;
    const render = () => {
      if (tsRef.current && window.turnstile && !widgetId.current) {
        widgetId.current = window.turnstile.render(tsRef.current, {
          sitekey: siteKey,
          callback: (value: string) => setToken(value),
          'expired-callback': () => setToken(''),
          'error-callback': () => setToken(''),
        });
      }
    };
    if (window.turnstile) render();
    else {
      const existing = document.getElementById('cf-ts');
      if (!existing) {
        const script = document.createElement('script');
        script.id = 'cf-ts';
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.onload = render;
        document.head.appendChild(script);
      } else existing.addEventListener('load', render);
    }
  }, [siteKey]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const v = {
      name: String(fd.get('name') ?? '').trim(),
      phone: String(fd.get('phone') ?? '').trim(),
      email: String(fd.get('email') ?? '').trim(),
      state: String(fd.get('state') ?? ''),
      city: String(fd.get('city') ?? '').trim(),
      quantity: Math.max(1, Number(fd.get('quantity') ?? 1) || 1),
      message: String(fd.get('message') ?? '').trim(),
      consent: fd.get('consent') === 'on',
      turnstileToken: token,
    };
    const err: Record<string, string> = {};
    if (v.name.length < 2) err.name = 'Please enter your name';
    if (!/^[+\d][\d\s()-]{6,}$/.test(v.phone)) err.phone = 'Please enter a valid phone number';
    if (v.email && !/^\S+@\S+\.\S+$/.test(v.email)) err.email = 'Please enter a valid email address';
    if (v.city.length < 2) err.city = 'Please enter your city or town';
    if (!STATES.includes(v.state)) err.state = 'Please select your state';
    if (!v.consent) err.consent = 'Consent is required';
    if (!v.turnstileToken) err.turnstile = 'Please complete the verification';
    setErrors(err);
    if (Object.keys(err).length) return;
    setState('sending');
    try {
      await submitEnquiry({ ...v, product: { id: p.id, name: p.name, sku: p.sku, model: p.modelNumber } });
      setState('ok');
    } catch {
      setState('error');
      setToken('');
      window.turnstile?.reset(widgetId.current);
    }
  }

  if (state === 'ok') {
    return (
      <div role="status" className="rounded-xl border border-[var(--cat-line)] bg-white p-5 text-[15px]">
        <p className="font-semibold">Thank you. Your request has been sent.</p>
        <p className="mt-1 text-[var(--cat-muted)]">Our team will contact you shortly about {p.name}.</p>
      </div>
    );
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-3 rounded-xl border border-[var(--cat-line)] bg-white p-4 sm:p-5">
      <Field label="Full name" error={errors.name}><input name="name" autoComplete="name" className={inputCls} /></Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Phone" error={errors.phone}><input name="phone" type="tel" autoComplete="tel" className={inputCls} /></Field>
        <Field label="Email (optional)" error={errors.email}><input name="email" type="email" autoComplete="email" className={inputCls} /></Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="State" error={errors.state}>
          <select name="state" className={inputCls} defaultValue=""><option value="" disabled>Select state</option>{STATES.map((s) => <option key={s} value={s}>{s}</option>)}</select>
        </Field>
        <Field label="City / town" error={errors.city}><input name="city" autoComplete="address-level2" className={inputCls} /></Field>
      </div>
      <Field label="Quantity"><input name="quantity" type="number" min={1} defaultValue={1} className={inputCls} /></Field>
      <Field label="Message (optional)">
        <textarea name="message" rows={3} defaultValue={`I would like a quote for ${p.name} (SKU ${p.sku}).`} className={`${inputCls} h-auto py-2.5`} />
      </Field>
      <label className="flex items-start gap-3 text-[13px]">
        <input type="checkbox" name="consent" className="mt-1 h-5 w-5 shrink-0" />
        <span>I consent to THURSTECH processing my contact details to respond to this enquiry.</span>
      </label>
      {errors.consent && <p role="alert" className="text-[12px] text-[#b3261e]">{errors.consent}</p>}
      {siteKey ? <div ref={tsRef} /> : <p className="text-[12px] text-[#b3261e]">Set PUBLIC_TURNSTILE_SITE_KEY to enable verification.</p>}
      {errors.turnstile && <p role="alert" className="text-[12px] text-[#b3261e]">{errors.turnstile}</p>}
      {state === 'error' && <p role="alert" className="text-[13px] text-[#b3261e]">Something went wrong. Please try again or use WhatsApp.</p>}
      <button type="submit" disabled={state === 'sending'} className="flow h-12 w-full rounded-[10px] bg-[var(--cat-ink)] text-[16px] font-medium text-white transition-transform active:scale-[0.98] disabled:opacity-60">
        <Flow>{state === 'sending' ? 'Sending…' : 'Send request'}</Flow>
      </button>
    </form>
  );
}

function Accordion({ title, open, onToggle, children }: { title: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <div className="border-b border-[var(--cat-line)]">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex w-full items-center justify-between py-4 text-left text-[17px] font-semibold tracking-[-0.01em] focus-visible:outline-2 focus-visible:outline-[var(--cat-ink)]"
      >
        {title}
        <ChevronDown className={`size-[18px] text-[var(--cat-muted)] transition-transform duration-300 ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      <div className={`grid transition-[grid-template-rows] duration-300 ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
        <div className="overflow-hidden">
          <div className="pb-5 text-[15px] leading-relaxed text-[var(--cat-ink)]/80">{children}</div>
        </div>
      </div>
    </div>
  );
}

export default function ProductDetail({ product: p, originRect, onClose }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<Element | null>(null);
  const touchX = useRef<number | null>(null);
  const [idx, setIdx] = useState(0);
  const [failed, setFailed] = useState<Record<number, boolean>>({});
  const [showQuote, setShowQuote] = useState(false);
  const [closing, setClosing] = useState(false);

  const stock = stockState(p);
  const wa = whatsappLink(import.meta.env.PUBLIC_WHATSAPP_NUMBER as string | undefined, p, typeof window !== 'undefined' ? window.location.href : '');

  const sections = useMemo(() => {
    const list: { title: string; body: ReactNode }[] = [];
    if (p.description) list.push({ title: 'Description', body: <p>{p.description}</p> });
    if (p.specs.length) {
      const m = new Map<string, Spec[]>();
      for (const s of p.specs) {
        const arr = m.get(s.group ?? '') ?? [];
        arr.push(s);
        m.set(s.group ?? '', arr);
      }
      list.push({
        title: 'Specifications',
        body: (
          <div className="space-y-4">
            {[...m.entries()].map(([group, specs]) => (
              <div key={group}>
                {group && <div className="mb-1 text-[12px] font-medium uppercase tracking-[0.12em] text-[var(--cat-muted)]">{group}</div>}
                <dl className="divide-y divide-[var(--cat-line)]">
                  {specs.map((s) => (
                    <div key={`${s.label}-${s.value}`} className="flex justify-between gap-4 py-2">
                      <dt className="min-w-0 text-[var(--cat-muted)] [overflow-wrap:anywhere]">{s.label}</dt>
                      <dd className="min-w-0 text-right font-medium text-[var(--cat-ink)] [overflow-wrap:anywhere]">{s.value}{s.unit ? ` ${s.unit}` : ''}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        ),
      });
    }
    if (p.warranty) list.push({ title: 'Warranty', body: <p>{p.warranty}</p> });
    return list;
  }, [p]);
  const [openSection, setOpenSection] = useState<string | null>(sections[0]?.title ?? null);

  // enter: wall fades in, product travels from its place on the shelf
  useLayoutEffect(() => {
    openerRef.current = document.activeElement;
    rootRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250, easing: 'ease-out' });
    const el = stageRef.current;
    if (el && originRect && !reduced()) {
      el.animate([{ transform: flipFrom(el, originRect) }, { transform: 'none' }], { duration: 520, easing: EASE });
    }
  }, []);

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
      if (openerRef.current instanceof HTMLElement) openerRef.current.focus({ preventScroll: true });
    };
  }, []);

  // exit: product travels back to the same spot on the shelf
  const close = () => {
    if (closing) return;
    setClosing(true);
    const el = stageRef.current;
    const slot = document.querySelector<HTMLElement>(`[data-product-slug="${CSS.escape(p.slug)}"]`);
    rootRef.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: 'ease-in', fill: 'forwards' });
    if (el && slot && !reduced()) {
      const a = el.animate([{ transform: 'none' }, { transform: flipFrom(el, slot.getBoundingClientRect()) }], { duration: 420, easing: EASE, fill: 'forwards' });
      a.onfinish = onClose;
    } else {
      window.setTimeout(onClose, reduced() ? 0 : 300);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); return; }
    if (e.key !== 'Tab' || !rootRef.current) return;
    const f = [...rootRef.current.querySelectorAll<HTMLElement>('button, a[href], input, textarea, [tabindex]:not([tabindex="-1"])')].filter((x) => !x.hasAttribute('disabled'));
    const first = f[0];
    const last = f[f.length - 1];
    if (!first || !last) return;
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };

  const imgs = p.images;
  const current = imgs[idx];
  const go = (d: number) => imgs.length > 1 && setIdx((i) => (i + d + imgs.length) % imgs.length);

  return (
    <div ref={rootRef} role="dialog" aria-modal="true" aria-label={p.name} onKeyDown={onKeyDown} className="thur-cat fixed inset-0 z-[60] overflow-y-auto">
      <div className="relative mx-auto grid min-h-full max-w-[1080px] grid-cols-1 items-center gap-8 px-5 pb-28 pt-20 md:grid-cols-[1.05fr_1fr] md:gap-14 md:pb-12">
        <div className="relative flex flex-col items-center justify-center md:h-[calc(100dvh-7rem)]">
          <div
            ref={stageRef}
            className="relative z-10 h-[42vh] w-full max-w-[520px] touch-pan-y select-none md:h-[56vh]"
            onTouchStart={(e) => { touchX.current = e.touches[0]?.clientX ?? null; }}
            onTouchEnd={(e) => {
              const x0 = touchX.current; const x1 = e.changedTouches[0]?.clientX;
              touchX.current = null;
              if (x0 != null && x1 != null && Math.abs(x1 - x0) > 40) go(x1 < x0 ? 1 : -1);
            }}
          >
            {current && !failed[idx] ? (
              <img src={current} alt={`${p.name}${imgs.length > 1 ? `, image ${idx + 1} of ${imgs.length}` : ''}`}
                loading={idx === 0 ? 'eager' : 'lazy'} fetchPriority={idx === 0 ? 'high' : 'auto'} decoding="async" draggable={false}
                onError={() => setFailed((f) => ({ ...f, [idx]: true }))}
                className="h-full w-full object-contain object-bottom mix-blend-multiply" />
            ) : (
              <div className="flex h-full w-full items-end justify-center pb-6"><Fan className="size-16 text-[var(--cat-faint)]" strokeWidth={1} aria-hidden /></div>
            )}
          </div>
          <div aria-hidden className="relative -mt-[1.5%] h-[18px] w-[86%] rounded-[3px] bg-[linear-gradient(to_bottom,#ffffff,#ececf0)] shadow-[0_18px_40px_-12px_rgba(0,0,0,0.18)]" />
          {imgs.length > 1 && (
            <div className="mt-6 flex gap-2">
              {imgs.map((src, i) => (
                <button key={src} type="button" aria-current={i === idx ? 'true' : undefined}
                  aria-label={`Show image ${i + 1} of ${imgs.length}`} onClick={() => setIdx(i)}
                  className={`size-14 overflow-hidden rounded-lg border bg-white p-1 ${i === idx ? 'border-[var(--cat-ink)]' : 'border-[var(--cat-line)] hover:border-[var(--cat-muted)]'}`}>
                  <img src={src} alt="" loading="lazy" decoding="async" className="size-full object-contain" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="relative z-20">
          <button ref={closeRef} type="button" onClick={close}
            className="-ml-1.5 mb-6 inline-flex items-center gap-0.5 rounded-md px-1.5 py-1 text-[15px] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-[var(--cat-ink)]">
            <ChevronLeft className="size-4" strokeWidth={2.2} aria-hidden /> Shelf
          </button>
          <div className="text-[14px] text-[var(--cat-muted)]">{[p.brand, p.category].filter(Boolean).join(' · ')}</div>
          <h2 className="cat-display mt-1 text-[clamp(28px,4vw,38px)] leading-[1.1] [overflow-wrap:anywhere]">{p.name}</h2>
          <p className="mt-2 text-[13px] text-[var(--cat-muted)] [overflow-wrap:anywhere]">SKU {p.sku}{p.modelNumber ? ` · Model ${p.modelNumber}` : ''}</p>
          {p.shortDescription && <p className="mt-3 text-[17px] leading-snug text-[var(--cat-muted)]">{p.shortDescription}</p>}

          <div className="mt-6 flex items-baseline gap-3 tabular-nums">
            <span className="text-[24px] font-semibold tracking-[-0.01em]">{priceLabel(p)}</span>
            <span className="text-[14px] text-[var(--cat-muted)]">{stock.label}</span>
          </div>

          <div className="sticky bottom-0 z-30 -mx-5 mt-6 flex flex-col gap-2.5 bg-[var(--cat-wall)] px-5 py-3 md:static md:mx-0 md:bg-transparent md:p-0 sm:flex-row">
            <button type="button" onClick={() => setShowQuote((v) => !v)} aria-expanded={showQuote}
              className="flow h-12 flex-1 rounded-[10px] bg-[var(--cat-ink)] text-[16px] font-medium tracking-[-0.01em] text-white transition-transform duration-100 hover:opacity-90 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cat-ink)]">
              <Flow>Request a quote</Flow>
            </button>
            {wa && (
              <a href={wa} target="_blank" rel="noopener noreferrer"
                className="flow inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-[10px] border border-[var(--cat-ink)] text-[16px] font-medium transition-colors hover:bg-[var(--cat-ink)] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cat-ink)]">
                <Flow><MessageCircle className="size-[18px]" aria-hidden /> WhatsApp enquiry</Flow>
              </a>
            )}
          </div>

          {showQuote && <div className="mt-4"><QuoteForm p={p} /></div>}

          {sections.length > 0 && (
            <div className="mt-8 border-t border-[var(--cat-line)]">
              {sections.map((s) => (
                <Accordion key={s.title} title={s.title} open={openSection === s.title} onToggle={() => setOpenSection(openSection === s.title ? null : s.title)}>
                  {s.body}
                </Accordion>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
