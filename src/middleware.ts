import { defineMiddleware } from "astro:middleware";
import { SECURITY_HEADERS } from "./lib/security-headers";

// Cloudflare Pages `_headers` does not apply to Worker (SSR) responses, so set them here too.
export const onRequest = defineMiddleware(async (_ctx, next) => {
  const res = await next();
  const hostname = new URL(_ctx.request.url).hostname.toLowerCase();
  if (hostname.endsWith(".workers.dev") || hostname.endsWith(".pages.dev")) {
    try { res.headers.set("X-Robots-Tag", "noindex, nofollow"); } catch { /* immutable */ }
  }
  if (import.meta.env.DEV) return res; // keep Vite HMR / local Supabase working
  try { for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.headers.set(k, v); } catch { /* immutable */ }
  if (/^\/admin(?:\/|$)/.test(new URL(_ctx.request.url).pathname)) {
    try { res.headers.set("X-Robots-Tag", "noindex, nofollow"); } catch { /* immutable */ }
  }
  return res;
});
