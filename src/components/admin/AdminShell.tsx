import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Activity from "lucide-react/dist/esm/icons/activity";
import ArrowDownRight from "lucide-react/dist/esm/icons/arrow-down-right";
import ArrowUpRight from "lucide-react/dist/esm/icons/arrow-up-right";
import Bell from "lucide-react/dist/esm/icons/bell";
import Boxes from "lucide-react/dist/esm/icons/boxes";
import ChevronLeft from "lucide-react/dist/esm/icons/chevron-left";
import ChevronRight from "lucide-react/dist/esm/icons/chevron-right";
import ClipboardList from "lucide-react/dist/esm/icons/clipboard-list";
import CircleAlert from "lucide-react/dist/esm/icons/circle-alert";
import Home from "lucide-react/dist/esm/icons/home";
import LayoutDashboard from "lucide-react/dist/esm/icons/layout-dashboard";
import LogOut from "lucide-react/dist/esm/icons/log-out";
import Menu from "lucide-react/dist/esm/icons/menu";
import Moon from "lucide-react/dist/esm/icons/moon";
import Package from "lucide-react/dist/esm/icons/package";
import PackageCheck from "lucide-react/dist/esm/icons/package-check";
import Sun from "lucide-react/dist/esm/icons/sun";
import Tags from "lucide-react/dist/esm/icons/tags";
import Users from "lucide-react/dist/esm/icons/users";
import UserRound from "lucide-react/dist/esm/icons/user-round";
import X from "lucide-react/dist/esm/icons/x";
import { adminClient } from "../../lib/supabase";
import EnquiriesPanel from "./EnquiriesPanel";
import InventoryPanel from "./InventoryPanel";
import type { AdminSection, StaffRole } from "./types";
import { relativeTime } from "./types";

const sb = adminClient();
const sections: Array<{ key: AdminSection; label: string; icon: typeof Home }> = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "inventory", label: "Inventory", icon: Package },
  { key: "enquiries", label: "Enquiries", icon: ClipboardList },
  { key: "requests", label: "Requests", icon: Activity },
  { key: "catalogue", label: "Catalogue", icon: Tags },
];

type Props = { name: string; role: StaffRole; onSignOut: () => Promise<void> };
type ProductStock = { id: string; name: string; stock_qty: number; reorder_level: number };
type RecentEnquiry = { id: string; reference_code: string; customer_name: string; status: string; created_at: string };
type RecentMovement = { id: string; delta: number; reason: string; created_at: string; products: { name: string } | null };
type Summary = {
  activeCount: number;
  lowStock: ProductStock[];
  outOfStock: ProductStock[];
  newCount: number;
  enquiries: RecentEnquiry[];
  movements: RecentMovement[];
};

function currentSection(): AdminSection {
  const hash = window.location.hash.slice(1);
  return sections.find((section) => section.key === hash)?.key ?? (hash === "staff" ? "staff" : "overview");
}

function StockSkeleton() {
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4" aria-label="Loading overview">
      {Array.from({ length: 4 }, (_, index) => <div key={index} className="h-32 animate-pulse rounded-xl border border-slate-200 bg-white" />)}
      <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white md:col-span-2" />
      <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white md:col-span-2" />
    </div>
  );
}

function Overview({ isDark, onNewCount }: { isDark: boolean; onNewCount: (count: number) => void }) {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      const [products, newEnquiries, enquiries, movements] = await Promise.all([
        sb.from("products")
          .select("id,name,stock_qty,reorder_level", { count: "exact" })
          .eq("is_active", true)
          .order("name")
          .limit(1000)
          .overrideTypes<ProductStock[], { merge: false }>(),
        sb.from("enquiries").select("id", { count: "exact", head: true }).eq("status", "new"),
        sb.from("enquiries")
          .select("id,reference_code,customer_name,status,created_at")
          .order("created_at", { ascending: false })
          .limit(5)
          .overrideTypes<RecentEnquiry[], { merge: false }>(),
        sb.from("stock_movements")
          .select("id,delta,reason,created_at,products(name)")
          .order("created_at", { ascending: false })
          .limit(5)
          .overrideTypes<RecentMovement[], { merge: false }>(),
      ]);
      const error = products.error ?? newEnquiries.error ?? enquiries.error ?? movements.error;
      if (error) {
        if (active) {
          setMessage(error.message);
          setLoading(false);
        }
        return;
      }

      const allProducts = products.data ?? [];
      const lowStock = allProducts.filter((product) => product.stock_qty <= product.reorder_level);
      const outOfStock = allProducts.filter((product) => product.stock_qty === 0);
      const result = {
        activeCount: products.count ?? allProducts.length,
        lowStock,
        outOfStock,
        newCount: newEnquiries.count ?? 0,
        enquiries: enquiries.data ?? [],
        movements: movements.data ?? [],
      };
      if (active) {
        setSummary(result);
        onNewCount(result.newCount);
        setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [onNewCount]);

  if (loading) return <StockSkeleton />;
  if (message) return <p role="alert" className={`rounded-xl border p-4 font-semibold ${isDark ? "border-[#1D4570] bg-[#0B2D50] text-[#FCA5A5]" : "border-red-200 bg-red-50 text-red-800"}`}>{message}</p>;
  if (!summary) return null;

  const needsAttention = new Set([...summary.lowStock, ...summary.outOfStock].map((product) => product.id)).size;
  const healthyCount = Math.max(0, summary.activeCount - needsAttention);
  const statCards = [
    { label: "Active products", value: summary.activeCount, icon: <PackageCheck size={20} />, tint: "bg-sky text-brand" },
    { label: "Low stock", value: summary.lowStock.length, icon: <CircleAlert size={20} />, tint: "bg-amber-100 text-amber-800" },
    { label: "Out of stock", value: summary.outOfStock.length, icon: <Boxes size={20} />, tint: "bg-red-100 text-red-800" },
    { label: "New enquiries", value: summary.newCount, icon: <ClipboardList size={20} />, tint: "bg-[#FFF0E6] text-[#9A3412]" },
  ];
  const panelClass = `rounded-xl border p-4 shadow-sm sm:p-5 ${isDark ? "border-[#1D4570] bg-[#0B2D50]" : "border-slate-200 bg-white"}`;
  const mutedClass = isDark ? "text-[#B9CDE3]" : "text-slate-600";

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        {statCards.map((card) => (
          <article key={card.label} className={panelClass}>
            <div className="flex items-start justify-between gap-3">
              <p className={`text-sm font-semibold ${mutedClass}`}>{card.label}</p>
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${card.tint}`}>{card.icon}</span>
            </div>
            <p className={`mt-4 text-3xl font-bold ${isDark ? "text-white" : "text-navy"}`}>{card.value}</p>
          </article>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <section className={`${panelClass} xl:col-span-2`}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className={`text-lg font-bold ${isDark ? "text-white" : "text-navy"}`}>Recent Activity</h2>
              <p className={`text-sm ${mutedClass}`}>Latest enquiries and stock changes</p>
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-bold ${isDark ? "bg-[#1D4570] text-[#B9CDE3]" : "bg-sky text-brand"}`}>Live data</span>
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <section aria-label="Recent enquiries">
              <h3 className={`mb-2 text-sm font-bold uppercase tracking-wide ${mutedClass}`}>Recent enquiries</h3>
              <div className={`divide-y ${isDark ? "divide-[#1D4570]" : "divide-slate-100"}`}>
                {summary.enquiries.map((enquiry) => (
                  <div key={enquiry.id} className="flex min-w-0 items-center gap-3 py-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-sky text-brand"><ClipboardList size={17} /></span>
                    <div className="min-w-0 flex-1">
                      <p className={`break-words text-sm font-semibold ${isDark ? "text-white" : "text-navy"}`}>{enquiry.reference_code} · {enquiry.customer_name}</p>
                      <p className={`text-xs ${mutedClass}`}>Enquiry · {enquiry.status}</p>
                    </div>
                    <time dateTime={enquiry.created_at} className={`shrink-0 text-xs ${mutedClass}`}>{relativeTime(enquiry.created_at)}</time>
                  </div>
                ))}
                {summary.enquiries.length === 0 && <p className={`py-3 text-sm ${mutedClass}`}>No recent enquiries.</p>}
              </div>
            </section>
            <section aria-label="Recently changed stock">
              <h3 className={`mb-2 text-sm font-bold uppercase tracking-wide ${mutedClass}`}>Recently changed stock</h3>
              <div className={`divide-y ${isDark ? "divide-[#1D4570]" : "divide-slate-100"}`}>
                {summary.movements.map((movement) => (
                  <div key={movement.id} className="flex min-w-0 items-center gap-3 py-3">
                    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${movement.delta >= 0 ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>
                      {movement.delta >= 0 ? <ArrowUpRight size={17} /> : <ArrowDownRight size={17} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className={`break-words text-sm font-semibold ${isDark ? "text-white" : "text-navy"}`}>{movement.products?.name ?? "Product"} · {movement.delta > 0 ? "+" : ""}{movement.delta}</p>
                      <p className={`break-words text-xs ${mutedClass}`}>{movement.reason}</p>
                    </div>
                    <time dateTime={movement.created_at} className={`shrink-0 text-xs ${mutedClass}`}>{relativeTime(movement.created_at)}</time>
                  </div>
                ))}
                {summary.movements.length === 0 && <p className={`py-3 text-sm ${mutedClass}`}>No recent stock movements.</p>}
              </div>
            </section>
          </div>
        </section>

        <aside className={`${panelClass} space-y-5`}>
          <div>
            <h2 className={`text-lg font-bold ${isDark ? "text-white" : "text-navy"}`}>Stock health</h2>
            <p className={`mt-1 text-sm ${mutedClass}`}>Active catalogue at a glance</p>
            <div className="mt-4 space-y-3">
              {[
                { label: "Healthy", value: healthyCount, color: "bg-green-600" },
                { label: "Low stock", value: summary.lowStock.length, color: "bg-amber-500" },
                { label: "Out of stock", value: summary.outOfStock.length, color: "bg-red-600" },
              ].map((bar) => (
                <div key={bar.label}>
                  <div className={`mb-1 flex justify-between text-sm ${mutedClass}`}><span>{bar.label}</span><strong className={isDark ? "text-white" : "text-navy"}>{bar.value}</strong></div>
                  <div className={`h-2 overflow-hidden rounded-full ${isDark ? "bg-[#1D4570]" : "bg-slate-100"}`}>
                    <div className={`h-full rounded-full ${bar.color}`} style={{ width: `${summary.activeCount ? Math.max(0, Math.min(100, bar.value / summary.activeCount * 100)) : 0}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div>
            <h3 className={`font-bold ${isDark ? "text-white" : "text-navy"}`}>Low stock</h3>
            {summary.lowStock.length ? (
              <ul className="mt-2 space-y-2">
                {summary.lowStock.slice(0, 5).map((product) => (
                  <li key={product.id} className={`flex min-w-0 justify-between gap-2 text-sm ${mutedClass}`}>
                    <span className="min-w-0 break-words">{product.name}</span>
                    <span className="shrink-0 font-semibold">{product.stock_qty}/{product.reorder_level}</span>
                  </li>
                ))}
              </ul>
            ) : <p className={`mt-2 text-sm ${mutedClass}`}>No active products need replenishment.</p>}
          </div>
        </aside>
      </div>
    </div>
  );
}

function NotBuiltYet({ title, isDark }: { title: string; isDark: boolean }) {
  return (
    <section className={`rounded-xl border p-5 ${isDark ? "border-[#1D4570] bg-[#0B2D50] text-[#B9CDE3]" : "border-slate-200 bg-white text-slate-600"}`}>
      <h2 className={`text-lg font-bold ${isDark ? "text-white" : "text-navy"}`}>{title}</h2>
      <p className="mt-2">Not built yet.</p>
    </section>
  );
}

export default function AdminShell({ name, role, onSignOut }: Props) {
  const [section, setSection] = useState<AdminSection>(() => {
    const initial = currentSection();
    return initial === "staff" && role !== "owner" ? "overview" : initial;
  });
  const [isDark, setIsDark] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [newCount, setNewCount] = useState(0);
  const [signOutError, setSignOutError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const [themeMessage, setThemeMessage] = useState("");
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const signOutNoRef = useRef<HTMLButtonElement>(null);
  const signOutDialogRef = useRef<HTMLElement>(null);
  const signOutReturnRef = useRef<HTMLElement | null>(null);
  const drawerWasOpen = useRef(false);

  useEffect(() => {
    try {
      setIsDark(window.localStorage.getItem("tt_admin_theme") === "dark");
    } catch {
      setThemeMessage("Theme preference could not be read in this browser.");
    }
  }, []);

  useEffect(() => {
    const update = () => {
      const current = currentSection();
      setSection(current === "staff" && role !== "owner" ? "overview" : current);
    };
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, [role]);

  const changeSection = useCallback((next: AdminSection) => {
    if (next === "staff" && role !== "owner") return;
    setSection(next);
    window.history.replaceState(null, "", `#${next}`);
    setDrawerOpen(false);
  }, [role]);

  const changeTheme = () => {
    const next = !isDark;
    setThemeMessage("");
    setIsDark(next);
    try {
      window.localStorage.setItem("tt_admin_theme", next ? "dark" : "light");
    } catch {
      setThemeMessage("Theme preference could not be saved in this browser.");
    }
  };

  function openSignOut() {
    const activeElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    signOutReturnRef.current = activeElement && drawerRef.current?.contains(activeElement) ? menuButtonRef.current : activeElement;
    setSignOutError("");
    setSignOutOpen(true);
    setDrawerOpen(false);
  }

  useEffect(() => {
    if (!drawerOpen) {
      if (drawerWasOpen.current) menuButtonRef.current?.focus();
      drawerWasOpen.current = false;
      return;
    }
    drawerWasOpen.current = true;
    const drawer = drawerRef.current;
    drawer?.querySelector<HTMLElement>("button, a[href]")?.focus();
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setDrawerOpen(false);
        return;
      }
      if (event.key !== "Tab" || !drawer) return;
      const focusable = [...drawer.querySelectorAll<HTMLElement>("button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled])")].filter((element) => element.getClientRects().length > 0);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  useEffect(() => {
    if (!signOutOpen) {
      signOutReturnRef.current?.focus();
      signOutReturnRef.current = null;
      return;
    }
    signOutNoRef.current?.focus();
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setSignOutOpen(false);
      if (event.key !== "Tab") return;
      const dialog = signOutDialogRef.current;
      if (!dialog) return;
      const focusable = [...dialog.querySelectorAll<HTMLElement>("button:not([disabled]), a[href]")].filter((element) => element.getClientRects().length > 0);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [signOutOpen]);

  async function confirmSignOut() {
    setSigningOut(true);
    setSignOutError("");
    try {
      await onSignOut();
      window.location.assign("/");
    } catch {
      setSignOutError("Could not sign out. Please try again.");
      setSigningOut(false);
    }
  }

  const panelClass = isDark ? "border-[#1D4570] bg-[#0B2D50] text-[#B9CDE3]" : "border-slate-200 bg-white text-slate-700";
  const pageClass = isDark ? "bg-[#071E36] text-[#B9CDE3]" : "bg-[#F4F6F9] text-slate-800";
  const headingClass = isDark ? "text-white" : "text-navy";

  async function signOutAndNavigate(event: React.MouseEvent<HTMLAnchorElement>, href: string) {
    event.preventDefault();
    try {
      await onSignOut();
      window.location.assign(href);
    } catch {
      setSignOutError("Could not sign out. Please try again.");
      setSignOutOpen(true);
    }
  }

  const sidebarContent = (mobile = false): ReactNode => (
    <>
      <div className={`flex min-h-[72px] items-center justify-between gap-2 border-b px-2 ${isDark ? "border-[#1D4570]" : "border-slate-200"} ${mobile || !collapsed ? "px-3" : ""}`}>
        <a href="/" onClick={(event) => void signOutAndNavigate(event, "/")} className="flex min-w-0 items-center gap-2 rounded-lg p-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand" aria-label="THURSTECH home">
          <img src="/brand/logo-icon.png" width={40} height={23} alt="" className="h-[23px] w-10 shrink-0 object-contain" />
          {(mobile || !collapsed) && (
            <span className="min-w-0">
              <span className={`block truncate text-sm font-bold ${headingClass}`}>THURSTECH Admin</span>
              <span className={`block text-xs capitalize ${isDark ? "text-[#B9CDE3]" : "text-slate-500"}`}>{role}</span>
            </span>
          )}
        </a>
        {mobile && <button type="button" className={`grid h-11 w-11 shrink-0 place-items-center rounded-lg border ${panelClass}`} aria-label="Close menu" onClick={() => setDrawerOpen(false)}><X size={20} /></button>}
      </div>
      <nav aria-label="Admin" className="flex-1 space-y-1 overflow-y-auto p-2">
        {sections.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            className={`relative flex min-h-12 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-semibold transition-colors ${section === key ? "border-l-4 border-brand bg-sky text-brand" : isDark ? "text-[#B9CDE3] hover:bg-[#12385F]" : "text-slate-700 hover:bg-slate-100"} ${collapsed && !mobile ? "justify-center px-1" : ""}`}
            aria-current={section === key ? "page" : undefined}
            title={collapsed && !mobile ? label : undefined}
            onClick={() => changeSection(key)}
          >
            <Icon size={20} className="shrink-0" />
            {(mobile || !collapsed) && <span className="min-w-0 flex-1">{label}</span>}
            {key === "enquiries" && newCount > 0 && (
              <span className={`grid min-h-6 min-w-6 place-items-center rounded-full px-1.5 text-xs font-bold ${section === key ? "bg-brand text-white" : "bg-brand text-white"}`} aria-label={`${newCount} new enquiries`}>
                {newCount > 99 ? "99+" : newCount}
              </span>
            )}
          </button>
        ))}
        {role === "owner" && (
          <button type="button" className={`flex min-h-12 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-semibold ${section === "staff" ? "border-l-4 border-brand bg-sky text-brand" : isDark ? "text-[#B9CDE3] hover:bg-[#12385F]" : "text-slate-700 hover:bg-slate-100"} ${collapsed && !mobile ? "justify-center px-1" : ""}`} onClick={() => changeSection("staff")} title={collapsed && !mobile ? "Staff" : undefined}>
            <Users size={20} className="shrink-0" />{(mobile || !collapsed) && "Staff"}
          </button>
        )}
        <a href="/" onClick={(event) => void signOutAndNavigate(event, "/")} aria-label={mobile || !collapsed ? undefined : "Home"} title={collapsed && !mobile ? "Home" : undefined} className={`flex min-h-12 items-center gap-3 rounded-lg px-3 text-sm font-semibold ${isDark ? "text-[#B9CDE3] hover:bg-[#12385F]" : "text-slate-700 hover:bg-slate-100"} ${collapsed && !mobile ? "justify-center px-1" : ""}`}>
          <Home size={20} className="shrink-0" />{(mobile || !collapsed) && "Home"}
        </a>
      </nav>
      <div className={`space-y-1 border-t p-2 ${isDark ? "border-[#1D4570]" : "border-slate-200"}`}>
        <button type="button" className={`flex min-h-12 w-full items-center gap-3 rounded-lg px-3 text-sm font-semibold ${isDark ? "text-[#B9CDE3] hover:bg-[#12385F]" : "text-slate-700 hover:bg-slate-100"} ${collapsed && !mobile ? "justify-center px-1" : ""}`} onClick={changeTheme} title={collapsed && !mobile ? (isDark ? "Light theme" : "Dark theme") : undefined}>
          {isDark ? <Sun size={20} className="shrink-0" /> : <Moon size={20} className="shrink-0" />}{(mobile || !collapsed) && (isDark ? "Light theme" : "Dark theme")}
        </button>
        <button type="button" className={`flex min-h-12 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-semibold text-red-700 hover:bg-red-50 ${collapsed && !mobile ? "justify-center px-1" : ""}`} onClick={openSignOut} title={collapsed && !mobile ? "Sign out" : undefined}>
          <LogOut size={20} className="shrink-0" />{(mobile || !collapsed) && "Sign out"}
        </button>
        {!mobile && <button type="button" className={`hidden min-h-11 w-full items-center justify-center gap-2 rounded-lg border-t text-sm md:flex ${isDark ? "border-[#1D4570] text-[#B9CDE3] hover:bg-[#12385F]" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`} onClick={() => setCollapsed((value) => !value)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
          {collapsed ? <ChevronRight size={18} /> : <><ChevronLeft size={18} /><span>Collapse</span></>}
        </button>}
      </div>
    </>
  );

  const sectionTitle = section === "overview" ? "Overview" : section === "inventory" ? "Inventory" : section === "enquiries" ? "Enquiries" : section === "staff" ? "Staff" : section === "requests" ? "Requests" : "Catalogue";

  return (
    <div className={`min-h-dvh w-full ${isDark ? "dark" : ""} ${pageClass}`}>
      <div className="flex min-h-dvh w-full">
        <aside className={`sticky top-0 hidden h-dvh shrink-0 flex-col border-r transition-[width] md:flex ${panelClass} ${collapsed ? "w-16" : "w-64"}`}>
          {sidebarContent()}
        </aside>

        {drawerOpen && (
          <div className="fixed inset-0 z-50 md:hidden">
            <button type="button" className="absolute inset-0 h-full w-full bg-black/50" aria-label="Close navigation menu" onClick={() => setDrawerOpen(false)} />
            <aside ref={drawerRef} className={`relative flex h-dvh w-[min(18rem,88vw)] flex-col border-r pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] shadow-xl ${panelClass}`} aria-label="Mobile admin navigation">
              {sidebarContent(true)}
            </aside>
          </div>
        )}

        <main className="min-w-0 flex-1">
          <header className={`sticky top-0 z-30 flex min-h-16 flex-wrap items-center justify-between gap-3 border-b px-4 py-2 sm:px-6 ${panelClass}`}>
            <div className="flex min-w-0 items-center gap-3">
              <button ref={menuButtonRef} type="button" className={`grid h-11 w-11 shrink-0 place-items-center rounded-lg border md:hidden ${panelClass}`} aria-label="Open menu" aria-expanded={drawerOpen} onClick={() => setDrawerOpen(true)}><Menu size={20} /></button>
              <div className="min-w-0">
                <h1 className={`truncate text-xl font-bold sm:text-2xl ${headingClass}`}>{sectionTitle}</h1>
                <p className={`hidden text-sm sm:block ${isDark ? "text-[#B9CDE3]" : "text-slate-500"}`}>Welcome back, {name}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <a href="/" onClick={(event) => void signOutAndNavigate(event, "/")} className={`inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm font-bold ${isDark ? "border-[#1D4570] text-white hover:bg-[#12385F]" : "border-slate-200 text-navy hover:bg-slate-50"}`} aria-label="Home">
                <Home size={18} /><span className="hidden md:inline">Home</span>
              </a>
              <button type="button" className={`grid h-11 w-11 place-items-center rounded-lg border ${panelClass}`} aria-label={isDark ? "Use light theme" : "Use dark theme"} onClick={changeTheme}>
                {isDark ? <Sun size={19} /> : <Moon size={19} />}
              </button>
              <button type="button" className={`relative grid h-11 w-11 place-items-center rounded-lg border ${panelClass}`} aria-label={newCount ? `${newCount} new enquiries` : "Notifications"} onClick={() => changeSection("enquiries")}>
                <Bell size={19} />
                {newCount > 0 && <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-[#F47721]" />}
              </button>
              <button type="button" className={`hidden min-h-11 items-center gap-2 rounded-lg border px-3 py-1.5 sm:flex ${panelClass}`} aria-label={`Account: ${name}, ${role}. Sign out`} onClick={openSignOut}>
                <UserRound size={18} />
                <span className="grid h-8 w-8 place-items-center rounded-full bg-sky text-sm font-bold text-brand">{name.slice(0, 1).toUpperCase()}</span>
                <span className="max-w-36"><span className={`block truncate text-sm font-semibold ${headingClass}`}>{name}</span><span className={`block text-xs capitalize ${isDark ? "text-[#B9CDE3]" : "text-slate-500"}`}>{role}</span></span>
              </button>
            </div>
          </header>

          <div className="space-y-4 p-4 sm:p-6">
            {themeMessage && <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-900">{themeMessage}</p>}
            {section === "overview" && <Overview isDark={isDark} onNewCount={setNewCount} />}
            {section === "inventory" && <InventoryPanel isDark={isDark} onSignOut={onSignOut} />}
            {section === "enquiries" && <EnquiriesPanel isDark={isDark} onNewCount={setNewCount} />}
            {(section === "requests" || section === "catalogue" || section === "staff") && <NotBuiltYet title={sectionTitle} isDark={isDark} />}
          </div>
        </main>
      </div>

      {signOutOpen && (
        <div className="fixed inset-0 z-[90] grid place-items-center bg-black/50 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !signingOut) setSignOutOpen(false); }}>
          <section ref={signOutDialogRef} role="dialog" aria-modal="true" aria-labelledby="sign-out-title" className={`w-full max-w-md rounded-xl border p-5 shadow-2xl ${panelClass}`}>
            <h2 id="sign-out-title" className={`text-xl font-bold ${headingClass}`}>Sign out of THURSTECH Admin?</h2>
            {signOutError && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{signOutError}</p>}
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button ref={signOutNoRef} type="button" className="btn btn-outline" onClick={() => setSignOutOpen(false)} disabled={signingOut}>No, stay</button>
              <button type="button" className="btn btn-primary" onClick={() => void confirmSignOut()} disabled={signingOut}>{signingOut ? "Signing out…" : "Yes, sign out"}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
