import type { APIRoute } from "astro";
import { SEO } from "../lib/seo";

export const GET: APIRoute = () => {
  const sitemapLines = SEO.siteUrl
    ? `\nSitemap: ${SEO.siteUrl}/sitemap-index.xml\nSitemap: ${SEO.siteUrl}/sitemap-products.xml`
    : "";
  return new Response(`User-agent: *\nAllow: /${sitemapLines}\n`, {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
};
