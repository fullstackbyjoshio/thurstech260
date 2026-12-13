import type { Product } from './types';

/** Same rule as the inventory spreadsheet: 10 pieces or fewer is "Almost sold out". */
export const LOW_STOCK_THRESHOLD = 10;

export const naira = (n: number): string => `₦${Math.round(n).toLocaleString('en-NG')}`;

export function priceLabel(p: Pick<Product, 'price' | 'priceMode'>): string {
  return p.priceMode === 'quote' || p.price == null ? 'Request a quote' : naira(p.price);
}

export type StockKey = 'in' | 'low' | 'out';

export function stockState(p: Pick<Product, 'quantity' | 'availability'>): { key: StockKey; label: string } {
  if (p.availability === 'pre_order') return { key: 'in', label: 'Pre-order' };
  if (p.availability === 'out_of_stock' || p.quantity <= 0) return { key: 'out', label: 'Out of stock' };
  if (p.quantity <= LOW_STOCK_THRESHOLD) return { key: 'low', label: 'Almost sold out' };
  return { key: 'in', label: 'In stock' };
}

export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/** WhatsApp link with a pre-filled, URL-encoded message. Returns null when no number is configured. */
export function whatsappLink(number: string | undefined, p: Product, pageUrl: string): string | null {
  const digits = (number ?? '').replace(/\D/g, '');
  if (!digits) return null;
  const lines = [
    'Hello THURSTECH, I would like to enquire about:',
    p.name,
    `SKU: ${p.sku}`,
    p.modelNumber ? `Model: ${p.modelNumber}` : '',
    pageUrl,
  ].filter(Boolean);
  return `https://wa.me/${digits}?text=${encodeURIComponent(lines.join('\n'))}`;
}
