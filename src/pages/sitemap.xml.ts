import type { APIRoute } from "astro";
import { publicClient } from "../lib/supabase";
export const prerender = false;

const STATIC = ["/", "/products/", "/services/", "/about/", "/contact/", "/privacy-policy/", "/terms/"];
export const GET: APIRoute = async ({ site }) => {
  const { data } = await publicClient().from("products").select("slug,updated_at").eq("is_active", true).limit(5000);
  const abs = (p: string) => new URL(p, site).href;
  const urls = [...STATIC.map((p) => `<url><loc>${abs(p)}</loc></url>`),
    ...(data ?? []).map((p) => `<url><loc>${abs(`/products/${p.slug}/`)}</loc><lastmod>${new Date(p.updated_at).toISOString()}</lastmod></url>`)];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join("")}</urlset>`,
    { headers: { "content-type": "application/xml", "cache-control": "public, max-age=3600" } });
};
