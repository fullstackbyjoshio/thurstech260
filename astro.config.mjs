import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
import react from "@astrojs/react";
import tailwind from "@astrojs/tailwind";
import sitemap from "@astrojs/sitemap";
import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";

const env = loadEnv(process.env.NODE_ENV ?? "development", process.cwd(), "");
const configuredSiteUrl = process.env.PUBLIC_SITE_URL || env.PUBLIC_SITE_URL;
let publicSiteUrl;
try {
  const parsed = configuredSiteUrl ? new URL(configuredSiteUrl) : undefined;
  if (
    parsed &&
    ["http:", "https:"].includes(parsed.protocol) &&
    !["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname) &&
    !parsed.hostname.endsWith(".localhost") &&
    !parsed.hostname.endsWith(".local")
  ) publicSiteUrl = parsed.origin;
} catch {
  // Invalid or absent public URLs disable absolute sitemap generation.
}
if (!publicSiteUrl) console.warn("[seo] PUBLIC_SITE_URL is missing or local; sitemap integration is disabled.");

// Static by default; catalogue pages opt into SSR with `export const prerender = false`.
export default defineConfig({
  output: "static",
  adapter: cloudflare({ platformProxy: { enabled: true }, imageService: "compile" }),
  ...(publicSiteUrl ? { site: publicSiteUrl } : {}),
  integrations: [
    react(),
    tailwind({ applyBaseStyles: false }),
    ...(publicSiteUrl
      ? [
          sitemap({
            customSitemaps: [`${publicSiteUrl}/sitemap-products.xml`],
            filter: (page) => {
              const pathname = new URL(page).pathname;
              return !/^\/(?:admin|login|api|404|load-error)(?:\/|$)/.test(pathname);
            },
          }),
        ]
      : []),
  ],
  trailingSlash: "always",
  build: { inlineStylesheets: "never" },
  vite: {
    resolve: {
      alias: { "@shared": fileURLToPath(new URL("./supabase/functions/_shared", import.meta.url)) },
    },
  },
});
