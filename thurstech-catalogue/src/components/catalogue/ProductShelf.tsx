import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Fan, Search, X } from 'lucide-react';
import './catalogue.css';
import type { DisplaySize, Product } from '../../lib/catalogue/types';
import { fetchProducts, subscribeToChanges } from '../../lib/catalogue/data';
import { chunk, priceLabel, stockState } from '../../lib/catalogue/format';
import ProductDetail from './ProductDetail';

/** Stage heights give believable relative scale: a thermostat never looks as big as a furnace. */
const STAGE: Record<DisplaySize, string> = {
  S: 'h-[104px] sm:h-[128px]',
  M: 'h-[150px] sm:h-[180px]',
  L: 'h-[190px] sm:h-[230px]',
  XL: 'h-[230px] sm:h-[280px]',
};

type Status = 'loading' | 'ready' | 'error';

function useColumns(): number {
  const [cols, setCols] = useState(4);
  useEffect(() => {
    const f = () => setCols(window.innerWidth < 640 ? 2 : window.innerWidth < 1024 ? 3 : 4);
    f();
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, []);
  return cols;
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cat-ink)] ${
        active
          ? 'border-[var(--cat-ink)] bg-[var(--cat-ink)] text-white'
          : 'border-[var(--cat-line)] text-[var(--cat-ink)] hover:border-[var(--cat-muted)]'
      }`}
    >
      {children}
    </button>
  );
}

/** The floating shelf slab, taken from the reference component. */
function Shelf() {
  return (
    <div aria-hidden className="relative -mt-[6px] h-[16px]">
      <div className="absolute inset-x-0 top-0 h-[8px] bg-[linear-gradient(to_bottom,#e6e6ea,#fbfbfd)]" />
      <div className="absolute inset-x-0 top-[8px] h-[8px] bg-[linear-gradient(to_bottom,#ffffff,#ececf0)] shadow-[0_1px_0_rgba(0,0,0,0.04)]" />
      <div className="absolute inset-x-[2%] top-[16px] h-[34px] bg-[radial-gradient(50%_100%_at_50%_0%,rgba(0,0,0,0.13),transparent)]" />
    </div>
  );
}

function ShelfItem({ p, hidden, onOpen }: { p: Product; hidden: boolean; onOpen: (p: Product, rect: DOMRect) => void }) {
  const [failed, setFailed] = useState(false);
  const src = p.images[0];
  const stock = stockState(p);
  return (
    <button
      type="button"
      data-product-slug={p.slug}
      onClick={(e) => onOpen(p, e.currentTarget.getBoundingClientRect())}
      aria-label={`${p.name}, ${priceLabel(p)}, ${stock.label}`}
      className={`group relative flex w-full cursor-pointer items-end justify-center rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-[var(--cat-ink)] ${STAGE[p.displaySize]}`}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-[14%] bottom-0 h-3 rounded-[50%] bg-[radial-gradient(closest-side,rgba(0,0,0,0.2),transparent)] transition-opacity duration-300 group-hover:opacity-60"
      />
      {src && !failed ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setFailed(true)}
          className={`relative h-full w-full object-contain object-bottom mix-blend-multiply transition-transform duration-300 ease-out group-hover:-translate-y-1 ${hidden ? 'opacity-0' : ''}`}
        />
      ) : (
        <Fan className="mb-2 size-10 text-[var(--cat-faint)]" strokeWidth={1.2} aria-hidden />
      )}
    </button>
  );
}

function Skeleton({ cols }: { cols: number }) {
  return (
    <div aria-hidden>
      {[0, 1].map((r) => (
        <div key={r} className="mb-14">
          <div className="grid items-end gap-3 px-3 sm:gap-8 sm:px-8" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))` }}>
            {Array.from({ length: cols }, (_, i) => (
              <div key={i} className="cat-skeleton h-[150px] sm:h-[180px]" />
            ))}
          </div>
          <Shelf />
        </div>
      ))}
    </div>
  );
}

export default function ProductShelf() {
  const cols = useColumns();
  const [products, setProducts] = useState<Product[]>([]);
  const [status, setStatus] = useState<Status>('loading');
  const [brand, setBrand] = useState<string | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [queryInput, setQueryInput] = useState('');
  const [openSlug, setOpenSlug] = useState<string | null>(null);
  const [origin, setOrigin] = useState<DOMRect | null>(null);

  // data: initial load, refetch on admin change, window focus
  const load = useCallback(async () => {
    try {
      setProducts(await fetchProducts());
      setStatus('ready');
    } catch {
      setStatus((s) => (s === 'ready' ? 'ready' : 'error'));
    }
  }, []);
  useEffect(() => {
    void load();
    const off = subscribeToChanges(() => void load());
    const onFocus = () => void load();
    window.addEventListener('focus', onFocus);
    return () => {
      off();
      window.removeEventListener('focus', onFocus);
    };
  }, [load]);

  // URL state: ?brand=&category=&q=&p=<slug>
  useEffect(() => {
    const read = () => {
      const q = new URLSearchParams(window.location.search);
      setBrand(q.get('brand'));
      setCategory(q.get('category'));
      setQuery(q.get('q') ?? '');
      setQueryInput(q.get('q') ?? '');
      setOpenSlug(q.get('p'));
    };
    read();
    window.addEventListener('popstate', read);
    return () => window.removeEventListener('popstate', read);
  }, []);
  const writeUrl = useCallback((patch: Record<string, string | null>, push = false) => {
    const q = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(patch)) {
      if (v) q.set(k, v);
      else q.delete(k);
    }
    const url = window.location.pathname + (q.toString() ? `?${q}` : '');
    if (push) window.history.pushState({ thurOpen: true }, '', url);
    else window.history.replaceState(window.history.state, '', url);
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => {
      if (queryInput.trim() !== query) {
        setQuery(queryInput.trim());
        writeUrl({ q: queryInput.trim() || null });
      }
    }, 200);
    return () => window.clearTimeout(t);
  }, [queryInput, query, writeUrl]);

  const pickBrand = (b: string | null) => { setBrand(b); writeUrl({ brand: b }); };
  const pickCategory = (c: string | null) => { setCategory(c); writeUrl({ category: c }); };
  const clearAll = () => { setBrand(null); setCategory(null); setQuery(''); setQueryInput(''); writeUrl({ brand: null, category: null, q: null }); };

  // filter options come from the data, so new brands and categories appear automatically
  const brands = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of products) if (p.brand) m.set(p.brand, (m.get(p.brand) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [products]);
  const categories = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of products) m.set(p.category, (m.get(p.category) ?? 0) + 1);
    return [...m.entries()];
  }, [products]);

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    return products.filter((p) => {
      if (brand && p.brand !== brand) return false;
      if (category && p.category !== category) return false;
      if (!q) return true;
      return [p.name, p.sku, p.modelNumber, p.brand, p.category].some((v) => v?.toLowerCase().includes(q));
    });
  }, [products, brand, category, query]);

  const groups = useMemo(() => {
    const m = new Map<string, Product[]>();
    for (const p of filtered) {
      const list = m.get(p.category) ?? [];
      list.push(p);
      m.set(p.category, list);
    }
    const cmp = (a: Product, b: Product) =>
      Number(b.featured) - Number(a.featured) || a.sortOrder - b.sortOrder || a.name.localeCompare(b.name);
    return [...m.entries()]
      .map(([name, items]) => ({ name, items: items.sort(cmp) }))
      .sort((a, b) => (a.items[0]?.sortOrder ?? 0) - (b.items[0]?.sortOrder ?? 0) || a.name.localeCompare(b.name));
  }, [filtered]);

  const open = openSlug ? products.find((p) => p.slug === openSlug) ?? null : null;
  const openProduct = (p: Product, rect: DOMRect) => {
    setOrigin(rect);
    setOpenSlug(p.slug);
    writeUrl({ p: p.slug }, true);
  };
  const closeProduct = () => {
    setOpenSlug(null);
    if (window.history.state?.thurOpen) window.history.back();
    else writeUrl({ p: null });
  };

  const filtersActive = Boolean(brand || category || query);

  return (
    <div className="thur-cat min-h-screen">
      <main className="mx-auto w-full max-w-[1080px] px-5 pb-16 pt-10">
        <header className="mb-8">
          <h1 className="cat-display text-[clamp(32px,5vw,48px)] leading-[1.05]">Products</h1>
          <p className="mt-2 max-w-[56ch] text-[15px] text-[var(--cat-muted)]">
            HVAC equipment and controls available from THURSTECH. Select a product for specifications, or request a quote.
          </p>
        </header>

        {status === 'ready' && products.length > 0 && (
          <div className="mb-10 space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[var(--cat-faint)]" aria-hidden />
              <input
                type="search"
                value={queryInput}
                onChange={(e) => setQueryInput(e.target.value)}
                placeholder="Search by name, SKU, model or brand"
                aria-label="Search products"
                className="h-11 w-full rounded-xl border border-[var(--cat-line)] bg-white pl-10 pr-4 text-[15px] outline-none transition-[border-color,box-shadow] focus:border-[var(--cat-ink)] focus:shadow-[0_0_0_1px_var(--cat-ink)]"
              />
            </div>
            {brands.length > 0 && (
              <div role="group" aria-label="Filter by brand" className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
                <Chip active={!brand} onClick={() => pickBrand(null)}>All brands</Chip>
                {brands.map(([b, n]) => (
                  <Chip key={b} active={brand === b} onClick={() => pickBrand(brand === b ? null : b)}>
                    {b} <span className="text-[var(--cat-faint)]">{n}</span>
                  </Chip>
                ))}
              </div>
            )}
            <div role="group" aria-label="Filter by category" className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
              <Chip active={!category} onClick={() => pickCategory(null)}>All categories</Chip>
              {categories.map(([c, n]) => (
                <Chip key={c} active={category === c} onClick={() => pickCategory(category === c ? null : c)}>
                  {c} <span className="text-[var(--cat-faint)]">{n}</span>
                </Chip>
              ))}
            </div>
            <div className="flex items-center justify-between text-[13px] text-[var(--cat-muted)]" aria-live="polite">
              <span>{filtered.length} {filtered.length === 1 ? 'product' : 'products'}</span>
              {filtersActive && (
                <button type="button" onClick={clearAll} className="inline-flex items-center gap-1 underline-offset-4 hover:underline">
                  <X className="size-3.5" aria-hidden /> Clear filters
                </button>
              )}
            </div>
          </div>
        )}

        {status === 'loading' && <Skeleton cols={cols} />}

        {status === 'error' && (
          <div role="alert" className="py-20 text-center">
            <p className="text-[17px] font-medium">We could not load the products.</p>
            <p className="mt-1 text-[14px] text-[var(--cat-muted)]">Check your connection and try again.</p>
            <button type="button" onClick={() => { setStatus('loading'); void load(); }} className="mt-5 h-11 rounded-[10px] bg-[var(--cat-ink)] px-6 text-[15px] font-medium text-white">
              Try again
            </button>
          </div>
        )}

        {status === 'ready' && products.length === 0 && (
          <div className="py-20 text-center">
            <p className="text-[17px] font-medium">Our catalogue is being updated.</p>
            <p className="mt-1 text-[14px] text-[var(--cat-muted)]">Please contact us and we will help you find the right equipment.</p>
            <a href="/contact" className="mt-5 inline-flex h-11 items-center rounded-[10px] bg-[var(--cat-ink)] px-6 text-[15px] font-medium text-white">Contact us</a>
          </div>
        )}

        {status === 'ready' && products.length > 0 && filtered.length === 0 && (
          <div className="py-20 text-center">
            <p className="text-[17px] font-medium">No products match your filters.</p>
            <button type="button" onClick={clearAll} className="mt-4 text-[14px] underline underline-offset-4">Clear filters</button>
          </div>
        )}

        {status === 'ready' &&
          groups.map((g) =>
            chunk(g.items, cols).map((row, ri) => (
              <section key={`${g.name}-${ri}`} aria-label={g.name} className="mb-14">
                {ri === 0 && (
                  <h2 className="mb-5 px-3 text-[12px] font-medium uppercase tracking-[0.14em] text-[var(--cat-muted)] sm:px-8">
                    {g.name} <span className="text-[var(--cat-faint)]">· {g.items.length}</span>
                  </h2>
                )}
                <div
                  className="relative z-10 grid items-end gap-3 px-3 sm:gap-8 sm:px-8"
                  style={{ gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))` }}
                >
                  {row.map((p) => (
                    <ShelfItem key={p.id} p={p} hidden={openSlug === p.slug} onOpen={openProduct} />
                  ))}
                </div>
                <Shelf />
                <div className="mt-5 grid gap-3 px-3 sm:gap-8 sm:px-8" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))` }}>
                  {row.map((p) => {
                    const s = stockState(p);
                    return (
                      <div key={p.id} className="text-center">
                        {p.brand && <div className="text-[11px] uppercase tracking-[0.12em] text-[var(--cat-faint)]">{p.brand}</div>}
                        <div className="line-clamp-2 text-[13px] font-medium leading-tight sm:text-[14px]">{p.name}</div>
                        <div className="mt-0.5 text-[12px] tabular-nums text-[var(--cat-muted)] sm:text-[13px]">{priceLabel(p)}</div>
                        <div className="mt-0.5 text-[11px] text-[var(--cat-faint)]">{s.label}</div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )),
          )}
      </main>

      {open && <ProductDetail key={open.id} product={open} originRect={origin} onClose={closeProduct} />}
    </div>
  );
}
