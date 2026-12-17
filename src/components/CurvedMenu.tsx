import { useCallback, useEffect, useRef, useState } from "react";
import { ClipboardList, Mail, MapPin, MessageCircle, Phone, type LucideIcon } from "lucide-react";

export interface NavItem {
  heading: string;
  href: string;
}

export interface FooterLink {
  label: string;
  href: string;
  icon: "phone" | "whatsapp" | "email" | "map" | "quote";
  quote?: boolean;
}

interface Props {
  navItems: NavItem[];
  footerLinks?: FooterLink[];
  currentPath?: string;
}

const ICONS: Record<FooterLink["icon"], LucideIcon> = {
  phone: Phone,
  whatsapp: MessageCircle,
  email: Mail,
  map: MapPin,
  quote: ClipboardList,
};
const EASE = "cubic-bezier(0.76, 0, 0.24, 1)";
const SLIDE_MS = 800;

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function Curve({ open, height }: { open: boolean; height: number }) {
  const [cx, setCx] = useState(-100);
  const current = useRef(-100);

  useEffect(() => {
    const target = open ? 100 : -100;
    const from = current.current;
    const duration = open ? 1000 : SLIDE_MS;
    if (prefersReducedMotion()) {
      current.current = target;
      setCx(target);
      return;
    }

    let frame = 0;
    const start = performance.now();
    const ease = (t: number) => t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      current.current = from + (target - from) * ease(progress);
      setCx(current.current);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [open]);

  return (
    <svg aria-hidden className="pointer-events-none absolute -left-[99px] top-0 h-full w-[100px] fill-white stroke-none">
      <path d={`M100 0 L200 0 L200 ${height} L100 ${height} Q${cx} ${height / 2} 100 0`} />
    </svg>
  );
}

function NavLink({
  item,
  index,
  active,
  onNavigate,
}: {
  item: NavItem;
  index: number;
  active: boolean;
  onNavigate: () => void;
}) {
  return (
    <a
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className="group flex items-center border-b border-navy/20 py-4 uppercase outline-none transition-colors focus-visible:bg-navy/5 md:py-6"
    >
      <span className="mr-2 text-3xl font-thin md:text-4xl">{index}.</span>
      <span className={`block text-3xl md:text-4xl ${active ? "font-normal" : "font-extralight"}`}>
        {item.heading.split("").map((character, characterIndex) => (
          <span
            key={`${character}-${characterIndex}`}
            style={{ transitionDelay: `${characterIndex * 25}ms` }}
            className="inline-block whitespace-pre transition-transform duration-300 ease-out group-hover:translate-x-3 group-focus-visible:translate-x-3 motion-reduce:transition-none"
          >
            {character}
          </span>
        ))}
      </span>
    </a>
  );
}

export default function CurvedMenu({ navItems, footerLinks = [], currentPath = "" }: Props) {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [height, setHeight] = useState(800);
  const panelRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const timer = useRef<number | undefined>(undefined);

  const openMenu = useCallback(() => {
    window.clearTimeout(timer.current);
    setHeight(window.innerHeight);
    setMounted(true);
    requestAnimationFrame(() => requestAnimationFrame(() => setOpen(true)));
  }, []);

  const closeMenu = useCallback((restoreFocus = false) => {
    setOpen(false);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(
      () => setMounted(false),
      prefersReducedMotion() ? 0 : SLIDE_MS,
    );
    if (restoreFocus) buttonRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (panelRef.current) panelRef.current.inert = !open;
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    const focusable = () => panelRef.current?.querySelectorAll<HTMLElement>("a[href]") ?? [];
    document.body.style.overflow = "hidden";
    focusable()[0]?.focus({ preventScroll: true });

    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu(true);
        return;
      }
      if (event.key !== "Tab") return;
      const links = focusable();
      if (!links.length) return;
      const first = links[0];
      const last = links[links.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, closeMenu]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const isActive = (href: string) =>
    href === "/" ? currentPath === "/" : currentPath.startsWith(href);
  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => open ? closeMenu(true) : openMenu()}
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        aria-controls="curved-menu-panel"
        className="relative z-[60] flex size-12 shrink-0 items-center justify-center bg-white text-navy shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
      >
        <span className="relative flex h-6 w-7 flex-col items-center justify-between" aria-hidden="true">
          <span className={`block h-[3px] w-7 bg-current transition-transform duration-300 ${open ? "translate-y-[10.5px] rotate-45" : ""}`} />
          <span className={`block h-[3px] w-7 bg-current transition-opacity duration-300 ${open ? "opacity-0" : ""}`} />
          <span className={`block h-[3px] w-7 bg-current transition-transform duration-300 ${open ? "-translate-y-[10.5px] -rotate-45" : ""}`} />
        </span>
      </button>

      {mounted && (
        <>
          <div
            aria-hidden="true"
            onClick={() => closeMenu(true)}
            className={`fixed inset-0 z-40 bg-black/40 transition-opacity duration-700 motion-reduce:transition-none ${open ? "opacity-100" : "opacity-0"}`}
          />
          <div
            ref={panelRef}
            id="curved-menu-panel"
            role="dialog"
            aria-modal="true"
            aria-hidden={!open}
            aria-label="Site navigation"
            style={{
              transform: open ? "translateX(0)" : "translateX(calc(100% + 100px))",
              transition: prefersReducedMotion() ? "none" : `transform ${SLIDE_MS}ms ${EASE}`,
            }}
            className="fixed right-0 top-0 z-50 h-[100dvh] w-screen max-w-[640px] overflow-y-auto bg-white font-sans text-navy"
          >
            <div className="flex min-h-full flex-col justify-between pb-3 pt-11">
              <nav aria-label="Main" className="px-6 sm:px-10 md:px-20">
                <p className="border-b border-navy/20 pb-1 text-sm uppercase tracking-[0.12em]">Navigation</p>
                {navItems.map((item, index) => (
                  <NavLink
                    key={item.href}
                    item={item}
                    index={index + 1}
                    active={isActive(item.href)}
                    onNavigate={() => closeMenu()}
                  />
                ))}
              </nav>
              {footerLinks.length > 0 && (
                <div className="flex w-full justify-between px-6 py-5 sm:px-10 md:px-20">
                  {footerLinks.map((link) => {
                    const Icon = ICONS[link.icon];
                    return (
                      <a
                        key={link.href}
                        href={link.href}
                        aria-label={link.label}
                        target={link.href.startsWith("http") ? "_blank" : undefined}
                        rel={link.href.startsWith("http") ? "noopener noreferrer" : undefined}
                        data-quote={link.quote ? "" : undefined}
                        onClick={() => closeMenu()}
                        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded p-2 text-navy transition-opacity hover:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy sm:min-h-0 sm:min-w-0"
                      >
                        <Icon size={24} aria-hidden="true" />
                      </a>
                    );
                  })}
                </div>
              )}
            </div>
            <Curve open={open} height={height} />
          </div>
        </>
      )}
    </>
  );
}
