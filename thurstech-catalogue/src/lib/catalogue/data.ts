import { getClient } from './client';
import { SEED_PRODUCTS } from './seed';
import type { Availability, DisplaySize, Product, Spec } from './types';

/** Public, safe view created by the migration. Never read the inventory table directly from the browser. */
const VIEW = 'catalogue_products';

type Row = Record<string, unknown>;

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v : null);

function asSpecs(v: unknown): Spec[] {
  if (!Array.isArray(v)) return [];
  const out: Spec[] = [];
  for (const s of v as Row[]) {
    const label = str(s?.label);
    const value = str(s?.value) ?? (typeof s?.value === 'number' ? String(s.value) : null);
    if (label && value) out.push({ label, value, unit: str(s?.unit) ?? undefined, group: str(s?.group) ?? undefined });
  }
  return out;
}

/** The ONLY place database column names are mapped. Adjust here if the view changes. */
export function mapRow(r: Row): Product {
  const size = (['S', 'M', 'L', 'XL'] as const).includes(r.display_size as DisplaySize) ? (r.display_size as DisplaySize) : 'M';
  const availability = (['available', 'out_of_stock', 'discontinued'] as const).includes(r.availability as Availability)
    ? (r.availability as Availability)
    : 'available';
  const price = r.price == null ? null : Number(r.price);
  return {
    id: String(r.id),
    sku: String(r.sku ?? ''),
    slug: String(r.slug ?? r.sku ?? r.id),
    name: String(r.name ?? ''),
    brand: str(r.brand),
    category: str(r.category) ?? 'Other',
    modelNumber: str(r.model_number),
    price: price != null && Number.isFinite(price) ? price : null,
    priceMode: r.price_mode === 'quote' ? 'quote' : 'fixed',
    quantity: Number(r.quantity ?? 0),
    availability,
    displaySize: size,
    featured: Boolean(r.featured),
    sortOrder: Number(r.sort_order ?? 0),
    shortDescription: str(r.short_description),
    description: str(r.description),
    warranty: str(r.warranty),
    images: Array.isArray(r.images) ? (r.images as unknown[]).filter((x): x is string => typeof x === 'string' && x !== '') : [],
    specs: asSpecs(r.specs),
  };
}

export async function fetchProducts(): Promise<Product[]> {
  const sb = getClient();
  if (!sb) {
    if (import.meta.env.DEV) return SEED_PRODUCTS; // local preview only
    throw new Error('Supabase is not configured');
  }
  const { data, error } = await sb.from(VIEW).select('*');
  if (error) throw error;
  return (data ?? []).map((r) => mapRow(r as Row));
}

/** Calls onChange whenever the admin changes inventory (via the catalogue_version row). Returns an unsubscribe fn. */
export function subscribeToChanges(onChange: () => void): () => void {
  const sb = getClient();
  if (!sb) return () => {};
  const channel = sb
    .channel('catalogue-version')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'catalogue_version' }, onChange)
    .subscribe();
  return () => {
    void sb.removeChannel(channel);
  };
}

export interface EnquiryInput {
  name: string;
  phone: string;
  email: string;
  quantity: number;
  message: string;
  product: { name: string; sku: string; model: string | null };
}

/**
 * Posts to the site's existing `submit-enquiry` edge function.
 * ALIGN the payload keys with that function's zod schema (supabase/functions/submit-enquiry).
 */
export async function submitEnquiry(input: EnquiryInput): Promise<void> {
  const url = import.meta.env.PUBLIC_SUPABASE_URL as string | undefined;
  if (!url) throw new Error('Supabase is not configured');
  const res = await fetch(`${url}/functions/v1/submit-enquiry`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: input.name,
      phone: input.phone,
      email: input.email,
      message: `${input.message}\n\nProduct: ${input.product.name}\nSKU: ${input.product.sku}${input.product.model ? `\nModel: ${input.product.model}` : ''}\nQuantity: ${input.quantity}`,
      source: 'catalogue',
    }),
  });
  if (!res.ok) throw new Error(`Enquiry failed (${res.status})`);
}
