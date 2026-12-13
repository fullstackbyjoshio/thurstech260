import type { APIRoute } from "astro";
import { listProducts } from "../lib/catalog";
import { SEO } from "../lib/seo";

export const prerender = false;

const escapeXml = (value: string) =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");

export const GET: APIRoute = async () => {
  if (!SEO.siteUrl) return new Response("Not found", { status: 404 });

  const firstPage = await listProducts({ page: 1, limit: 1000 });
  const products = [...firstPage.products];
  for (let page = 2; page <= firstPage.pages; page += 1) {
    const result = await listProducts({ page, limit: 1000 });
    products.push(...result.products);
  }

  const urls = products.map(({ slug }) => {
    const loc = escapeXml(`${SEO.siteUrl}/products/${encodeURIComponent(slug)}/`);
    return `<url><loc>${loc}</loc></url>`;
  });
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join("")}</urlset>`,
    { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } },
  );
};
