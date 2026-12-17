import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { adminClient, imageUrl, SUPABASE_URL } from "../../lib/supabase";
import ProductForm from "./ProductForm";
import type { AdminProduct, ProductBrand, ProductCategory } from "./types";

const sb = adminClient();
const PAGE_SIZE = 50;
const MAX_PRODUCTS = 100;
type Filter = "all" | "active" | "archived" | "low";

function legacyImageUrl(path: string) {
  if (/^https?:\/\//i.test(path)) return path;
  if (/^[^/]+\/(?:detail|thumb)\.webp$/i.test(path)) {
    return `${SUPABASE_URL}/storage/v1/object/public/product-images/${path.replace(/\/detail\.webp$/i, "/thumb.webp")}`;
  }
  return new URL(path, window.location.origin).href;
}

export default function InventoryPanel({ isDark, onSignOut }: { isDark: boolean; onSignOut: () => Promise<void> }) {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [brands, setBrands] = useState<ProductBrand[]>([]);
  const [count, setCount] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [message, setMessage] = useState("");
  const [toast, setToast] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [formProduct, setFormProduct] = useState<AdminProduct | undefined>();
  const [formOpen, setFormOpen] = useState(false);
  const [adjustingId, setAdjustingId] = useState<string | null>(null);
  const [confirmProduct, setConfirmProduct] = useState<AdminProduct | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  const loadProducts = useCallback(async (append: boolean, start = 0) => {
    setMessage("");
    if (append) setLoadingMore(true);
    else setLoading(true);
    const end = Math.min(start + PAGE_SIZE, MAX_PRODUCTS) - 1;
    try {
      const [{ data, error, count: total }, categoryResult, brandResult] = await Promise.all([
        sb.from("products")
          .select("id,sku,slug,category_id,brand_id,name,description,model_number,short_description,warranty,display_size,sort_order,pricing_type,price,availability_mode,stock_qty,reorder_level,specs,is_featured,is_active,images,created_at,updated_at,brands(name,slug),categories(name,slug),product_images(id,storage_path,alt_text,width,height,sort_order)", { count: "exact" })
          .order("created_at", { ascending: false })
          .range(start, end)
          .overrideTypes<AdminProduct[], { merge: false }>(),
        sb.from("categories").select("id,name,slug").eq("is_active", true).order("name").overrideTypes<ProductCategory[], { merge: false }>(),
        sb.from("brands").select("id,name,slug").eq("is_active", true).order("name").overrideTypes<ProductBrand[], { merge: false }>(),
      ]);

      const failure = error ?? categoryResult.error ?? brandResult.error;
      if (failure) {
        setMessage(failure.message);
        return;
      }

      const received = data ?? [];
      setProducts((current) => append ? [...current, ...received] : received);
      setCount(total ?? 0);
      setOffset(start + received.length);
      if (!append) {
        setCategories(categoryResult.data ?? []);
        setBrands(brandResult.data ?? []);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load products.");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => { void loadProducts(false); }, [loadProducts]);

  const visibleProducts = useMemo(() => products.filter((product) => {
    if (filter === "active" && !product.is_active) return false;
    if (filter === "archived" && product.is_active) return false;
    if (filter === "low" && (!product.is_active || product.stock_qty > product.reorder_level)) return false;
    const query = search.trim().toLowerCase();
    return !query || product.name.toLowerCase().includes(query) || product.sku.toLowerCase().includes(query);
  }), [products, filter, search]);

  async function adjustStock(event: FormEvent<HTMLFormElement>, product: AdminProduct) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const delta = Number(formData.get("delta"));
    const reason = String(formData.get("reason") ?? "").trim();
    if (!Number.isInteger(delta) || delta === 0 || reason.length < 3) {
      setMessage("Enter a non-zero whole-number change and a reason of at least 3 characters.");
      return;
    }
    setBusyAction(true);
    setMessage("");
    try {
      const { error } = await sb.rpc("adjust_product_stock", {
        p_product_id: product.id,
        p_delta: delta,
        p_reason: reason,
      });
      if (error) {
        setMessage(error.message);
        return;
      }
      setAdjustingId(null);
      await loadProducts(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not adjust stock.");
    } finally {
      setBusyAction(false);
    }
  }

  async function toggleActive() {
    if (!confirmProduct) return;
    setBusyAction(true);
    setMessage("");
    try {
      const { error } = await sb.from("products")
        .update({ is_active: !confirmProduct.is_active })
        .eq("id", confirmProduct.id);
      if (error) {
        setMessage(error.message);
        return;
      }
      setConfirmProduct(null);
      await loadProducts(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not change product visibility.");
    } finally {
      setBusyAction(false);
    }
  }

  const filters: Array<{ key: Filter; label: string }> = [
    { key: "all", label: "All" },
    { key: "active", label: "Active" },
    { key: "archived", label: "Archived" },
    { key: "low", label: "Low stock" },
  ];

  return (
    <section aria-label="Inventory" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 flex-1">
          <label className={`label ${isDark ? "!text-[#B9CDE3]" : ""}`} htmlFor="inventory-search">Search products</label>
          <input id="inventory-search" className={`field ${isDark ? "!border-[#1D4570] !bg-[#0B2D50] !text-white" : ""}`} type="search" value={search} onChange={(event) => setSearch(event.currentTarget.value)} placeholder="Search by name or SKU" />
        </div>
        <button type="button" className="btn btn-primary shrink-0" onClick={() => { setFormProduct(undefined); setFormOpen(true); }}>Add product</button>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter products">
        {filters.map(({ key, label }) => (
          <button key={key} type="button" className={`btn !min-h-11 !px-3 ${filter === key ? "bg-brand text-white" : isDark ? "border border-[#1D4570] bg-[#0B2D50] text-[#B9CDE3] hover:bg-[#12385F]" : "btn-outline"}`} aria-pressed={filter === key} onClick={() => setFilter(key)}>{label}</button>
        ))}
      </div>

      {message && <p role="alert" className={`rounded-lg border p-3 font-semibold ${isDark ? "border-[#7F1D1D] bg-[#450A0A] text-[#FECACA]" : "border-red-200 bg-red-50 text-red-800"}`}>{message}</p>}
      {toast && <p role="status" className={`rounded-lg border p-3 font-semibold ${isDark ? "border-green-800 bg-green-950 text-green-200" : "border-green-200 bg-green-50 text-green-800"}`}>{toast}</p>}
      {loading && Array.from({ length: 4 }, (_, index) => <div key={index} className={`h-36 animate-pulse rounded-xl border ${isDark ? "border-[#1D4570] bg-[#0B2D50]" : "border-slate-200 bg-white"}`} aria-hidden="true" />)}
      {!loading && visibleProducts.length === 0 && <p className={`rounded-xl border p-5 ${isDark ? "border-[#1D4570] bg-[#0B2D50] text-[#B9CDE3]" : "border-slate-200 bg-white text-slate-600"}`}>No products match this filter.</p>}

      <div className="grid gap-3 xl:grid-cols-2">
        {!loading && visibleProducts.map((product) => {
          const firstImage = [...product.product_images].sort((a, b) => a.sort_order - b.sort_order)[0];
          const legacyImage = product.images?.find((image) => typeof image === "string" && image.trim());
          const imageSrc = firstImage
            ? imageUrl(firstImage.storage_path, "thumb")
            : legacyImage
              ? legacyImageUrl(legacyImage)
              : null;
          return (
            <article key={product.id} className={`min-w-0 rounded-xl border p-4 shadow-sm ${isDark ? "border-[#1D4570] bg-[#0B2D50] text-[#B9CDE3]" : "border-slate-200 bg-white"}`}>
              <div className="flex min-w-0 gap-3">
                {imageSrc ? (
                  <div className="aspect-[6/5] h-20 w-24 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                    <img src={imageSrc} alt={firstImage?.alt_text ?? ""} width={96} height={80} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                  </div>
                ) : (
                  <div className="grid aspect-[6/5] h-20 w-24 shrink-0 place-items-center rounded-lg bg-slate-100 text-xs text-slate-500">No image</div>
                )}
                <div className="min-w-0 flex-1">
                  <h3 className={`break-words font-bold ${isDark ? "text-white" : "text-navy"}`}>{product.name}</h3>
                  <p className={`break-words text-sm ${isDark ? "text-[#B9CDE3]" : "text-slate-600"}`}>SKU: {product.sku}</p>
                  <p className={`break-words text-sm ${isDark ? "text-[#B9CDE3]" : "text-slate-600"}`}>{product.brands?.name ?? "No brand"} · {product.categories?.name ?? "No category"}</p>
                  <p className={`mt-1 font-semibold ${isDark ? "text-white" : "text-navy"}`}>{product.pricing_type === "quote_only" ? "Quote only" : `₦${Number(product.price ?? 0).toLocaleString("en-NG")}`}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${product.is_active ? "bg-green-100 text-green-900" : "bg-slate-200 text-slate-800"}`}>{product.is_active ? "Active" : "Archived"}</span>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${product.stock_qty <= 0 ? "bg-red-100 text-red-900" : product.stock_qty <= product.reorder_level ? "bg-amber-100 text-amber-900" : "bg-sky text-navy"}`}>
                    {product.stock_qty <= 0 ? "Out of stock" : product.stock_qty <= product.reorder_level ? "Low stock" : `${product.stock_qty} in stock`}
                  </span>
                </div>
              </div>

              {adjustingId === product.id && (
                <form onSubmit={(event) => void adjustStock(event, product)} className={`mt-4 grid gap-2 rounded-lg p-3 sm:grid-cols-[minmax(6rem,0.5fr)_minmax(12rem,1fr)_auto] sm:items-end ${isDark ? "bg-[#071E36]" : "bg-sky"}`}>
                  <div><label className={`label ${isDark ? "!text-[#B9CDE3]" : ""}`} htmlFor={`delta-${product.id}`}>Change (+/-)</label><input id={`delta-${product.id}`} name="delta" type="number" step="1" required className={`field ${isDark ? "!border-[#1D4570] !bg-[#0B2D50] !text-white" : ""}`} placeholder="+/- qty" /></div>
                  <div><label className={`label ${isDark ? "!text-[#B9CDE3]" : ""}`} htmlFor={`reason-${product.id}`}>Reason</label><input id={`reason-${product.id}`} name="reason" minLength={3} required className={`field ${isDark ? "!border-[#1D4570] !bg-[#0B2D50] !text-white" : ""}`} placeholder="Delivery received" /></div>
                  <div className="flex gap-2">
                    <button className="btn btn-brand" type="submit" disabled={busyAction}>{busyAction ? "Saving…" : "Apply"}</button>
                    <button className="btn btn-outline" type="button" onClick={() => setAdjustingId(null)} disabled={busyAction}>Cancel</button>
                  </div>
                </form>
              )}

              <div className={`mt-4 flex flex-wrap gap-2 border-t pt-3 ${isDark ? "border-[#1D4570]" : "border-slate-100"}`}>
                <button type="button" className="btn btn-outline" onClick={() => { setFormProduct(product); setFormOpen(true); }}>Edit</button>
                <button type="button" className="btn btn-outline" onClick={() => setAdjustingId((current) => current === product.id ? null : product.id)}>Adjust stock</button>
                <button type="button" className="btn btn-outline" onClick={() => setConfirmProduct(product)}>{product.is_active ? "Archive" : "Restore"}</button>
                <a
                  className="btn btn-outline ml-auto"
                  href={`/products/${product.slug}/`}
                  onClick={async (event) => {
                    event.preventDefault();
                    try {
                      await onSignOut();
                      window.location.assign(`/products/${product.slug}/`);
                    } catch {
                      setMessage("Could not sign out. Please try again.");
                    }
                  }}
                >
                  View product
                </a>
              </div>
            </article>
          );
        })}
      </div>

      {!loading && offset < count && offset < MAX_PRODUCTS && (
        <button type="button" className="btn btn-outline w-full" onClick={() => void loadProducts(true, offset)} disabled={loadingMore}>
          {loadingMore ? "Loading…" : `Load more products (${Math.min(count - offset, MAX_PRODUCTS - offset)} available)`}
        </button>
      )}
      {!loading && count > MAX_PRODUCTS && offset >= MAX_PRODUCTS && <p className="text-center text-sm text-slate-600">Showing the first {MAX_PRODUCTS} products. Refine your search to find other products.</p>}

      {formOpen && (
        <ProductForm
          product={formProduct}
          isDark={isDark}
          categories={categories}
          brands={brands}
          onCancel={() => setFormOpen(false)}
          onSaved={(id, created) => {
            if (!id) {
              setMessage("The saved product was not returned by the database.");
              return;
            }
            setFormOpen(false);
            setToast(created ? "Product added" : "Product updated");
            setTimeout(() => setToast(""), 4000);
            setOffset(0);
            void loadProducts(false, 0);
          }}
        />
      )}

      {confirmProduct && (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-black/50 p-4">
          <section role="dialog" aria-modal="true" aria-labelledby="archive-title" className={`w-full max-w-md rounded-xl border p-5 shadow-xl ${isDark ? "border-[#1D4570] bg-[#0B2D50] text-[#B9CDE3]" : "bg-white"}`}>
          <h2 id="archive-title" className={`text-xl font-bold ${isDark ? "text-white" : "text-navy"}`}>{confirmProduct.is_active ? "Archive product?" : "Restore product?"}</h2>
          <p className="mt-2 break-words">{confirmProduct.name} will {confirmProduct.is_active ? "be hidden from the website" : "be visible on the website"}.</p>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button type="button" className="btn btn-outline" autoFocus onClick={() => setConfirmProduct(null)} disabled={busyAction}>No, stay</button>
              <button type="button" className="btn btn-primary" onClick={() => void toggleActive()} disabled={busyAction}>{busyAction ? "Saving…" : confirmProduct.is_active ? "Yes, archive" : "Yes, restore"}</button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
