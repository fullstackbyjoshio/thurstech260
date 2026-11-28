import { createClient } from "@supabase/supabase-js";

export const SUPABASE_URL = import.meta.env.PUBLIC_SUPABASE_URL as string;
const ANON = import.meta.env.PUBLIC_SUPABASE_ANON_KEY as string;

/** Anonymous, stateless client for server-rendered public reads (RLS limits it to active/published rows). */
export const publicClient = () =>
  createClient(SUPABASE_URL, ANON, { auth: { persistSession: false, autoRefreshToken: false } });

/** Browser client for the /admin island only (persists the staff session). */
const makeAdmin = () =>
  createClient(SUPABASE_URL, ANON, { auth: { persistSession: true, autoRefreshToken: true } });
let admin: ReturnType<typeof makeAdmin> | null;
export const adminClient = () => (admin ??= makeAdmin());

/** Image convention: admin upload writes `<id>/detail.webp` and `<id>/thumb.webp`; product_images.storage_path = detail path. */
export const imageUrl = (path: string, size: "thumb" | "detail" = "detail") =>
  `${SUPABASE_URL}/storage/v1/object/public/product-images/${size === "thumb" ? path.replace("detail.webp", "thumb.webp") : path}`;
