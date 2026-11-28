import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
import react from "@astrojs/react";
import tailwind from "@astrojs/tailwind";
import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";

const env = loadEnv(process.env.NODE_ENV ?? "development", process.cwd(), "");

// Static by default; catalogue pages opt into SSR with `export const prerender = false`.
export default defineConfig({
  site: env.PUBLIC_SITE_URL || process.env.PUBLIC_SITE_URL || "http://localhost:4321",
  output: "static",
  adapter: cloudflare({ platformProxy: { enabled: true }, imageService: "compile" }),
  integrations: [react(), tailwind({ applyBaseStyles: false })],
  trailingSlash: "always",
  build: { inlineStylesheets: "never" },
  vite: {
    resolve: {
      alias: { "@shared": fileURLToPath(new URL("./supabase/functions/_shared", import.meta.url)) },
    },
  },
});
