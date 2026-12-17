export type AdminSection = "overview" | "inventory" | "enquiries" | "requests" | "catalogue" | "staff";
export type StaffRole = "owner" | "staff";

export interface AdminProductImage {
  id: string;
  storage_path: string;
  alt_text: string | null;
  width: number | null;
  height: number | null;
  sort_order: number;
}

export interface AdminProduct {
  id: string;
  sku: string;
  slug: string;
  category_id: string | null;
  brand_id: string | null;
  name: string;
  description: string | null;
  model_number: string | null;
  short_description: string | null;
  warranty: string | null;
  display_size: "S" | "M" | "L" | "XL";
  sort_order: number;
  pricing_type: "fixed_price" | "quote_only";
  price: number | null;
  availability_mode: "normal" | "pre_order" | "discontinued";
  stock_qty: number;
  reorder_level: number;
  specs: Record<string, string>;
  is_featured: boolean;
  is_active: boolean;
  images: string[] | null;
  created_at: string;
  updated_at: string;
  brands: { name: string; slug: string } | null;
  categories: { name: string; slug: string } | null;
  product_images: AdminProductImage[];
}

export interface AdminEnquiryItem {
  id: string;
  name_snapshot: string;
  sku_snapshot: string;
  quantity: number;
  price_snapshot: number | null;
}

export interface AdminEnquiry {
  id: string;
  reference_code: string;
  customer_name: string;
  phone_e164: string;
  state: string;
  city: string;
  notes: string | null;
  status: "new" | "contacted" | "quoted" | "won" | "closed";
  created_at: string;
  enquiry_items: AdminEnquiryItem[];
}

export interface ProductCategory {
  id: string;
  name: string;
  slug: string;
}

export interface ProductBrand {
  id: string;
  name: string;
  slug: string;
}

export const enquiryStatuses: AdminEnquiry["status"][] = ["new", "contacted", "quoted", "won", "closed"];

export function relativeTime(value: string): string {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return "Just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}
