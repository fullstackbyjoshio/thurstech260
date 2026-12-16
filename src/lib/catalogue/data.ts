import { SEED_PRODUCTS } from './seed';
import { publicClient } from '../supabase';
import type { Availability, DisplaySize, Product, Spec } from './types';

/** Public, safe view created by the migration. Never read the inventory table directly from the browser. */
const VIEW = 'catalogue_products';

type Row = Record<string, unknown>;

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v : null);

function asSpecs(v: unknown): Spec[] {
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    return Object.entries(v as Record<string, unknown>)
      .filter(([, value]) => typeof value === 'string' || typeof value === 'number')
      .map(([label, value]) => ({ label, value: String(value) }));
  }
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
  const availability: Availability =
    r.availability === 'pre_order'
      ? 'pre_order'
      : r.availability === 'discontinued'
        ? 'discontinued'
        : r.availability === 'out_of_stock'
          ? 'out_of_stock'
          : Number(r.quantity ?? 0) <= 0
            ? 'out_of_stock'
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
    priceMode: r.price_mode === 'quote' || r.price_mode === 'quote_only' ? 'quote' : 'fixed',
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
  const url = import.meta.env.PUBLIC_SUPABASE_URL as string | undefined;
  const key = import.meta.env.PUBLIC_SUPABASE_ANON_KEY as string | undefined;
  if (!url || !key) {
    if (import.meta.env.DEV) return SEED_PRODUCTS.filter((product) => !/^\s*\[?sample\]?/i.test(product.name)); // local preview only
    throw new Error('Supabase is not configured');
  }
  const sb = publicClient();
  const { data, error } = await sb.from(VIEW).select('*');
  if (error) throw error;
  const products = (data ?? [])
    .map((r) => mapRow(r as Row))
    .filter((product) => !/^\s*\[?sample\]?/i.test(product.name));
  if (products.length < 2) return products;

  const { data: timestamps, error: timestampError } = await sb
    .from('products')
    .select('id,created_at')
    .eq('is_active', true)
    .in('id', products.map((product) => product.id));
  if (timestampError) throw timestampError;

  const createdAtById = new Map((timestamps ?? []).map((row) => [String(row.id), Date.parse(row.created_at)]));
  products.sort((a, b) => {
    const aCreatedAt = createdAtById.get(a.id);
    const bCreatedAt = createdAtById.get(b.id);
    if (aCreatedAt === undefined) return bCreatedAt === undefined ? b.sortOrder - a.sortOrder : 1;
    if (bCreatedAt === undefined) return -1;
    return bCreatedAt - aCreatedAt;
  });
  return products;
}

/** Calls onChange whenever the admin changes inventory (via the catalogue_version row). Returns an unsubscribe fn. */
export function subscribeToChanges(onChange: () => void): () => void {
  const sb = publicClient();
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
  state: string;
  city: string;
  consent: boolean;
  turnstileToken: string;
  product: { id: string; name: string; sku: string; model: string | null };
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
    headers: {
      'Content-Type': 'application/json',
      apikey: import.meta.env.PUBLIC_SUPABASE_ANON_KEY as string,
    },
    body: JSON.stringify({
      idempotency_key: crypto.randomUUID(),
      turnstile_token: input.turnstileToken,
      customer_name: input.name,
      phone: input.phone,
      email: input.email,
      state: input.state,
      city: input.city,
      notes: `${input.message}\n\nProduct: ${input.product.name}\nSKU: ${input.product.sku}${input.product.model ? `\nModel: ${input.product.model}` : ''}\nQuantity: ${input.quantity}`,
      consent: input.consent,
      items: [{ product_id: input.product.id, quantity: input.quantity }],
    }),
  });
  if (!res.ok) throw new Error(`Enquiry failed (${res.status})`);
}
