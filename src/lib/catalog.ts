import { publicClient } from "./supabase";

export interface Product {
  id: string; slug: string; name: string; sku: string; description?: string | null;
  pricing_type: "fixed_price" | "quote_only"; price: number | null;
  availability_mode: "normal" | "pre_order" | "discontinued";
  stock_qty: number; reorder_level: number; is_featured: boolean; specs?: ProductSpec[] | Record<string, string>;
  brands: { name: string; slug: string } | null; categories: { name: string; slug: string } | null;
  product_images: { storage_path: string; alt_text: string | null; sort_order: number }[];
}
export interface ProductSpec {
  label: string;
  value: string;
  unit?: string | null;
  group?: string | null;
}
export const PAGE_SIZE = 12;

export function stockStatus(p: Pick<Product, "availability_mode" | "stock_qty" | "reorder_level">) {
  if (p.availability_mode === "discontinued") return { label: "Unavailable", cls: "bg-slate-200 text-slate-800" };
  if (p.availability_mode === "pre_order") return { label: "Pre-order", cls: "bg-sky text-navy" };
  if (p.stock_qty <= 0) return { label: "Out of stock", cls: "bg-red-100 text-red-900" };
  if (p.stock_qty <= p.reorder_level) return { label: "Low stock", cls: "bg-amber-100 text-amber-900" };
  return { label: "In stock", cls: "bg-green-100 text-green-900" };
}
export const formatNgn = (n: number) => `₦${new Intl.NumberFormat("en-NG").format(n)}`;
export const primaryImage = (p: Product) => [...(p.product_images ?? [])].sort((a, b) => a.sort_order - b.sort_order)[0] ?? null;

const cols = (brand: boolean, cat: boolean, full: boolean) =>
  `id,slug,name,sku,pricing_type,price,availability_mode,stock_qty,reorder_level,is_featured${full ? ",description,specs" : ""},` +
  `brands${brand ? "!inner" : ""}(name,slug),categories${cat ? "!inner" : ""}(name,slug),product_images(storage_path,alt_text,sort_order)`;

export async function listProducts(o: { q?: string; category?: string; brand?: string; page?: number; featured?: boolean; limit?: number }) {
  const page = Math.max(1, o.page ?? 1), size = o.limit ?? PAGE_SIZE, from = (page - 1) * size;
  let q = publicClient().from("products").select(cols(!!o.brand, !!o.category, false), { count: "exact" })
    .eq("is_active", true).not("name", "ilike", "[SAMPLE]%")
    .order("is_featured", { ascending: false }).order("name").range(from, from + size - 1);
  if (o.featured) q = q.eq("is_featured", true);
  if (o.category) q = q.eq("categories.slug", o.category);
  if (o.brand) q = q.eq("brands.slug", o.brand);
  if (o.q) q = q.textSearch("search", o.q.slice(0, 80), { type: "websearch", config: "simple" });
  const { data, count, error } = await q;
  if (error) console.error("listProducts", error.message);
  return { products: (data ?? []) as unknown as Product[], total: count ?? 0, page, pages: Math.max(1, Math.ceil((count ?? 0) / size)) };
}
export async function getProduct(slug: string) {
  const { data, error } = await publicClient().from("products").select(cols(false, false, true))
    .eq("slug", slug).eq("is_active", true).not("name", "ilike", "[SAMPLE]%").maybeSingle();
  if (error) throw error;
  return data ? (data as unknown as Product) : null;
}
export async function listCategories() {
  const { data } = await publicClient().from("categories").select("name,slug").eq("is_active", true).order("sort_order");
  return data ?? [];
}
export async function listBrands() {
  const { data } = await publicClient().from("brands").select("name,slug").eq("is_active", true).order("sort_order");
  return data ?? [];
}
