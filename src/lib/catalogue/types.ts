export type DisplaySize = 'S' | 'M' | 'L' | 'XL';
export type Availability = 'available' | 'pre_order' | 'out_of_stock' | 'discontinued';

/** One technical specification. Only specs a product actually has are stored and shown. */
export interface Spec {
  label: string;
  value: string;
  unit?: string;
  group?: string;
}

export interface Product {
  id: string;
  sku: string;
  slug: string;
  name: string;
  brand: string | null;
  category: string;
  modelNumber: string | null;
  /** NGN. null when the product is quote-only. */
  price: number | null;
  priceMode: 'fixed' | 'quote';
  quantity: number;
  availability: Availability;
  displaySize: DisplaySize;
  featured: boolean;
  sortOrder: number;
  shortDescription: string | null;
  description: string | null;
  warranty: string | null;
  images: string[];
  specs: Spec[];
}
