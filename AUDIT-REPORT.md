# THURSTECH Website Audit

Read-only audit of the repository and a successful production build. No project source, dependencies, or database were changed during the audit. The only deliverable created is this report.

## 1. Summary

| Category | CRITICAL | HIGH | MEDIUM | LOW |
|---|---:|---:|---:|---:|
| Application security | 0 | 1 | 4 | 2 |
| `npm audit` advisories | 5 | 7 | 7 | 2 |
| Database drift | 0 | 0 | 1 | 0 |
| SEO and rendering | 0 | 0 | 2 | 0 |
| Performance and images | 0 | 0 | 1 | 1 |
| Accessibility | 0 | 0 | 1 | 4 |
| Other functionality | 0 | 0 | 0 | 1 |

Severity counts for npm are advisories as reported by `npm audit`, not a count of distinct root causes.

## 2. TOP 10 THINGS TO FIX FIRST

1. Triage the 5 critical and 7 high npm advisories; review each affected package and upgrade path before deploying.
2. Enforce owner MFA assurance in database authorization, not only in the admin UI.
3. Make the enquiry rate-limit query fail closed or alert when it errors; it currently can treat a failed count as zero.
4. Configure and verify the production `PUBLIC_SITE_URL` so canonical URLs and sitemaps are emitted.
5. Apply or reconcile the catalogue-view migration: the live view previously returned PostgreSQL `42703` because `created_at` was absent.
6. Add expiry/anonymization coverage for every enquiry status and monitor whether the retention cron job is scheduled.
7. Protect the browser-direct EmailJS form with provider restrictions/quotas or a validated, rate-limited server endpoint.
8. Server-render product cards/links on the home and products pages so search crawlers can discover products without JavaScript.
9. Optimize the large product JPEGs and confirm the 12 identical inventory/product asset pairs have distinct required paths before removing duplicates.
10. Fix the nested `<main>` landmark, then verify the gallery keyboard pattern, touch targets, and long-value wrapping.

## 3. Findings

### 3.1 Security

- **SEC-01 — HIGH — `src/components/AdminApp.tsx`; `supabase/migrations/20261128000002_functions.sql`; `supabase/migrations/20261128000003_rls_and_grants.sql`.** Owner MFA is checked by the admin UI but not by the database helper functions used in authorization policies; an owner session without MFA assurance can bypass the UI gate and make privileged database requests. Enforce `aal2` for owner operations in database authorization and test the policy/RPC paths.
- **SEC-02 — MEDIUM — `supabase/functions/submit-enquiry/index.ts`.** The rate-limit count query error is not checked and a null count is treated as zero; a database error can therefore fail open. Check the query error and reject/alert rather than treating it as no prior submissions.
- **SEC-03 — MEDIUM — `supabase/migrations/20261128000005_retention.sql`; `src/pages/privacy-policy.astro`.** The retention job anonymizes only enquiries marked `won` or `closed`, while the policy says data is anonymized after up to 12 months. Cover all statuses or accurately narrow the published retention promise.
- **SEC-04 — MEDIUM — `supabase/migrations/20261128000005_retention.sql`.** Scheduling failures are caught and reported only as a notice, so anonymization could silently stop running. Provision/verify the cron job separately and alert if it is missing or stale.
- **SEC-05 — MEDIUM — `src/components/quote/QuoteDialog.tsx`.** EmailJS is called directly from the browser; the honeypot is client-controlled and is not server-side rate limiting. Restrict allowed origins/templates and provider quotas, or route through a server-validated, rate-limited endpoint.
- **SEC-06 — LOW — `supabase/functions/submit-enquiry/index.ts`.** Existing enquiry lookup occurs before Turnstile verification and the replay response contains enquiry details; someone who obtains an idempotency key may retrieve details without completing the challenge. Avoid returning PII on replay or require an additional requester-bound proof.
- **SEC-07 — LOW — `public/_headers`; `src/lib/security-headers.ts`.** CSP allows `'unsafe-inline'` scripts, reducing protection against script injection. Move to nonces/hashes when compatible with Astro island hydration.
- **SEC-08 — INFO — `.gitignore`; `.env.example`; `supabase/.temp/start-secrets/supabase_edge_runtime_thurstech/env/docker.env`.** `.env` is ignored and `.env.example` is present; no high-confidence credential formats were found in tracked files or the scanned history. A generated, ignored local environment file contains secrets at lines 3, 6, and 7; only the first four characters are shown: `eyJh`, `sb_s`, `supe`. Do not commit or share that generated file; rotate credentials if it was exposed.
- **SEC-09 — INFO — `supabase/migrations/20261128000003_rls_and_grants.sql`; `supabase/migrations/20261128000004_storage.sql`; `supabase/migrations/20261213145417_catalogue_integration.sql`.** Migration-defined policies revoke broad grants and enable RLS; anonymous writes to product/enquiry tables and image uploads are not granted. Product/project image buckets are public-read, with staff-gated writes, 2 MiB limit, and image MIME allow-list. These are repository definitions, not verification of deployed policy state.
- **SEC-10 — INFO — `src/components/AdminApp.tsx`; `src/lib/supabase.ts`; `supabase/functions/submit-enquiry/index.ts`; `src/components/ui/page-not-found.tsx`.** Admin UI authentication is not an authorization boundary; RLS is. Browser code uses the public anon key, while privileged enquiry creation is restricted to the Edge Function/service role. WhatsApp text is URL-encoded. The `innerHTML` uses found only clear generated animation containers; no user-controlled HTML sink or `eval` use was found in the reviewed paths.

#### Migration-defined database access matrix

The following is what the checked-in migrations define; it is not a complete live database permission inspection.

| Table/view | Anonymous access from migrations | Authenticated access from migrations |
|---|---|---|
| `staff` | No grants | Read own row (or any row as owner); owner-only CRUD |
| `categories`, `brands`, `products` | Read active rows | Staff CRUD; public active-row read policies remain |
| `product_images` | Read images for active products | Staff CRUD |
| `projects` | Read published rows | Staff CRUD |
| `project_images` | Read images for published projects | Staff CRUD |
| `site_settings` | Read public rows | Staff read all; owner-only CRUD |
| `stock_movements` | No grants | Staff read; writes through security-definer functions |
| `enquiries` | No grants | Staff read; status-only update |
| `enquiry_items` | No grants | Staff read |
| `requests` | No grants | Staff read; status-only update |
| `audit_log` | No grants | Owner read; no direct write grant |
| `catalogue_version` | Read; no writes | Read; no direct writes |
| `catalogue_products` view | Select of active, non-discontinued, non-sample products | Select; view is `security_invoker` |

RLS is enabled and broad grants are revoked for the 13 baseline tables; catalogue integration adds `catalogue_version` and the public catalogue view. `product-images` and `project-images` storage buckets are public-read; write policies are staff-gated.

`submit-enquiry` accepts only origins in `ALLOWED_ORIGINS` (others get 403), supports `POST`/`OPTIONS`, caps the raw body at 16 KiB, and validates a strict Zod schema (including consent, bounded contact fields, a UUID idempotency key, 1–50 unique products, and quantities 1–500). It verifies Turnstile with a six-second timeout and limits submissions to 5 per hashed IP per 15 minutes. Product price/availability is looked up server-side. Production origin configuration was not checked; the rate-limit query error handling is SEC-02.

#### `npm audit`

`npm audit` reported **21 advisories: 5 critical, 7 high, 7 moderate, and 2 low**. Some suggested remediation paths require major upgrades. No dependency changes or `npm audit fix` were run. Individual package/advisory names and `npm outdated` status were not retained in the audit output; see NOT CHECKED.

### 3.2 SEO and metadata

- **SEO-01 — MEDIUM — `astro.config.mjs`; `src/lib/seo.ts`; `src/components/SEO.astro`; `src/pages/robots.txt.ts`; `src/pages/sitemap-products.xml.ts`.** `PUBLIC_SITE_URL` is unset/local in the audited build. This disables sitemap integration, omits canonical and absolute social URLs, and makes `/sitemap-products.xml` return 404. Set a valid production URL in deployment configuration and verify the built sitemap index and product sitemap.
- **SEO-02 — MEDIUM — `src/components/home/HomeProductShelf.tsx`; `src/components/catalogue/ProductShelf.tsx`; `src/pages/index.astro`; `src/pages/products/index.astro`.** Home and catalogue product cards are loaded in client effects, so initial HTML has no product links/content for crawlers without JavaScript. Server-render the public product list or otherwise provide crawlable product links in the initial response.
- **SEO-03 — INFO — `src/layouts/Base.astro`; `src/components/SEO.astro`; `src/components/JsonLd.astro`; `src/pages/products/[slug].astro`.** Shared source includes `lang="en-NG"`, viewport, favicon, theme color, title/description, conditional canonical/OG/Twitter tags, and JSON-LD for the HVAC business, website, homepage FAQs, and product pages. Product details are SSR and have product-specific metadata/schema. Admin has a noindex meta and response header. Exact title/description lengths, one-H1 counts, heading order, and rendered schema validity were not mechanically verified.
- **SEO-04 — INFO — `src/pages/robots.txt.ts`; `astro.config.mjs`.** The robots response allows `/` and advertises sitemap endpoints only when the site URL exists. Sitemap filtering excludes admin/login/API/404/load-error paths; no cart or thank-you route was found in the route listing. Admin is noindexed, but robots does not explicitly disallow `/admin/`; robots rules are not an authorization control.

### 3.3 Sitemap and routes

- The build did not generate a sitemap index because the site URL was missing/local. Product sitemap output depends on the SSR `/sitemap-products.xml` endpoint and the live catalogue. Production domain correctness and the live product URL list were not verified.
- The source route listing contains home, about, services, contact, products list/detail, admin, privacy policy, terms, load-error, 404, robots, and the product sitemap endpoint. No thank-you or cart page route was found.
- `src/pages/404.astro` provides a custom 404 route. Production HTTP behavior and internal-link reachability were not tested.

### 3.4 Performance and image loading

- **PERF-01 — MEDIUM — `public/products/`; `public/inventory/`; `public/brand/og-default.jpg`; `src/components/catalogue/ShelfParts.tsx`.** Product shelf images use plain `<img src>` without responsive `srcset` or explicit intrinsic dimensions, and full-size JPEG assets are roughly 369–450 KB. `og-default.jpg` is about 1.06 MB and was not referenced by the searched source (the configured SEO default is `/hero/hero-1440.webp`). Generate appropriately sized modern product variants and verify whether the OG image is needed.
- **PERF-02 — LOW — `public/inventory/`; `public/products/`.** Twelve byte-identical image pairs exist under separate inventory/product paths (list in the cleanup section). This duplicates shipped bytes; confirm database/runtime references before consolidating.
- Product shelf `<img>` elements set `loading="lazy"` and `decoding="async"`; card image URLs are not shown to use thumbnails. Hero asset output includes responsive AVIF/WebP variants. `Base.astro` preloads the DM Serif font on the home page; a hero preload/fetch-priority declaration was not verified.
- **Build footprint:** `dist/` totals **10,572,830 bytes (10.08 MiB)** across 133 files. Its JS files total **575,434 bytes (562 KiB)** and CSS totals **71,063 bytes (69.4 KiB)**. Largest browser JS assets include Supabase at 222.2 KiB and the client runtime at 133.3 KiB. The 855.2 KiB Supabase worker chunk is server-side output, not a browser chunk.
- **Top 20 largest `dist/` files:**

| Size | Path |
|---:|---|
| 1,085.4 KiB | `dist/brand/og-default.jpg` |
| 855.2 KiB | `dist/_worker.js/chunks/supabase_-4odirq2.mjs` |
| 449.9 KiB | `dist/inventory/Gemini_Generated_Image_8xntfp8xntfp8xnt.jpeg` |
| 449.9 KiB | `dist/products/TT-HVAC-002.jpeg` |
| 425.1 KiB | `dist/inventory/Gemini_Generated_Image_n5nkmfn5nkmfn5nk (3).jpeg` |
| 425.1 KiB | `dist/products/TT-HVAC-012.jpeg` |
| 377.3 KiB | `dist/inventory/Gemini_Generated_Image_n5nkmfn5nkmfn5nk (2).jpeg` |
| 377.3 KiB | `dist/products/TT-HVAC-004.jpeg` |
| 370.7 KiB | `dist/inventory/Gemini_Generated_Image_n5nkmfn5nkmfn5nk.jpeg` |
| 370.7 KiB | `dist/products/TT-HVAC-003.jpeg` |
| 368.8 KiB | `dist/inventory/indoor split.jpeg` |
| 368.8 KiB | `dist/products/TT-HVAC-001.jpeg` |
| 368.5 KiB | `dist/inventory/Gemini_Generated_Image_8xntfp8xntfp8xnt (1).jpeg` |
| 368.5 KiB | `dist/products/TT-HVAC-011.jpeg` |
| 248.2 KiB | `dist/_worker.js/chunks/astro/server_BcreQ7Ux.mjs` |
| 222.2 KiB | `dist/_astro/supabase.BdcDKYIt.js` |
| 133.3 KiB | `dist/_astro/client.Bz692-Ao.js` |
| 120.6 KiB | `dist/_worker.js/chunks/render-context_BUs-htbZ.mjs` |
| 105.0 KiB | `dist/service-section-images/install.webp` |
| 99.5 KiB | `dist/_worker.js/chunks/Base_CaRce8j1.mjs` |

- Fonts in build output include Inter (100/200/400/700) and DM Serif Display (400), with WOFF/WOFF2 files. Font display behavior and full preload efficiency were not audited.

### 3.5 Database drift

- **DB-01 — MEDIUM — `supabase/migrations/20261216190000_add_created_at_to_catalogue_view.sql`; `src/lib/catalogue/data.ts`.** A prior live request verified that `catalogue_products.created_at` is absent and failed with PostgreSQL code `42703` (“column catalogue_products.created_at does not exist”). The latest migration defines that view column; the current application avoids ordering on it by fetching timestamps separately from `products`. Whether the migration is unapplied or live state diverged another way is unknown. To synchronize the live view, run the exact SQL body from `supabase/migrations/20261216190000_add_created_at_to_catalogue_view.sql` in the Supabase SQL editor:

  ```sql
  create or replace view public.catalogue_products
  with (security_invoker = true) as
  select p.id, p.sku, p.slug, p.name, b.name as brand, c.name as category,
         p.model_number, p.price, p.pricing_type as price_mode,
         p.stock_qty as quantity, p.availability_mode as availability,
         p.display_size, p.is_featured as featured, p.sort_order,
         p.short_description, p.description, p.warranty, p.specs, p.images,
         p.created_at
  from public.products p
  left join public.brands b on b.id = p.brand_id
  join public.categories c on c.id = p.category_id
  where p.is_active = true
    and p.availability_mode <> 'discontinued'
    and p.name not ilike '[SAMPLE]%';

  grant select on public.catalogue_products to anon, authenticated;
  ```

- **Migration application status — NOT CHECKED except the verified view discrepancy.** The repository contains `20261128000001_schema.sql`, `20261128000002_functions.sql`, `20261128000003_rls_and_grants.sql`, `20261128000004_storage.sql`, `20261128000005_retention.sql`, `20261213145417_catalogue_integration.sql`, `20261213162500_extra_catalogue_products.sql`, `20261213170620_hide_sample_catalogue_products.sql`, `20261213175708_exclude_sample_products_publicly.sql`, and `20261216190000_add_created_at_to_catalogue_view.sql`. Deployed migration history was not queried, so the status of the other files is unknown.
- Prior read-only catalogue checks found 12 active non-sample products, one featured product, and image paths in the `images` field. The checked-in product paths resolve to local public assets. This is a prior sample, not a fresh exhaustive live inventory check.

### 3.6 Repository footprint and unneeded files

- **Repository size:** 31.67 MiB excluding `node_modules` and `.git`; `.git` is 12,742,115 bytes (12.15 MiB). Including `.git`, the measured total excluding `node_modules` is about 43.82 MiB.
- **Largest 30 files, excluding `node_modules` and `.git`:**

| Size | Path |
|---:|---|
| 4,043.6 KiB | `.wrangler/state/v3/observability/miniflare-wobs-trace-store/a590acd76969f996ec6e4b599c3c09f58c283a76f2d61392b5d3046caf557602.sqlite-wal` |
| 3,159.8 KiB | `.wrangler/tmp/dev-KDBABu/r0funt79jfp.js.map` |
| 2,005.4 KiB | `.wrangler/tmp/dev-KDBABu/r0funt79jfp.js` |
| 1,085.4 KiB | `dist/brand/og-default.jpg` |
| 1,085.4 KiB | `public/brand/og-default.jpg` |
| 855.2 KiB | `.wrangler/tmp/dev-KDBABu/chunks/supabase_-4odirq2.mjs` |
| 855.2 KiB | `.wrangler/tmp/pages-dXOafZ/chunks/supabase_-4odirq2.mjs` |
| 855.2 KiB | `dist/_worker.js/chunks/supabase_-4odirq2.mjs` |
| 486.4 KiB | `package-lock.json` |
| 449.9 KiB | `dist/inventory/Gemini_Generated_Image_8xntfp8xntfp8xnt.jpeg` |
| 449.9 KiB | `dist/products/TT-HVAC-002.jpeg` |
| 449.9 KiB | `public/inventory/Gemini_Generated_Image_8xntfp8xntfp8xnt.jpeg` |
| 449.9 KiB | `public/products/TT-HVAC-002.jpeg` |
| 425.1 KiB | `dist/inventory/Gemini_Generated_Image_n5nkmfn5nkmfn5nk (3).jpeg` |
| 425.1 KiB | `dist/products/TT-HVAC-012.jpeg` |
| 425.1 KiB | `public/inventory/Gemini_Generated_Image_n5nkmfn5nkmfn5nk (3).jpeg` |
| 425.1 KiB | `public/products/TT-HVAC-012.jpeg` |
| 424.0 KiB | `.wrangler/state/v3/observability/miniflare-wobs-trace-store/a590acd76969f996ec6e4b599c3c09f58c283a76f2d61392b5d3046caf557602.sqlite` |
| 377.3 KiB | `dist/inventory/Gemini_Generated_Image_n5nkmfn5nkmfn5nk (2).jpeg` |
| 377.3 KiB | `dist/products/TT-HVAC-004.jpeg` |
| 377.3 KiB | `public/inventory/Gemini_Generated_Image_n5nkmfn5nkmfn5nk (2).jpeg` |
| 377.3 KiB | `public/products/TT-HVAC-004.jpeg` |
| 370.7 KiB | `dist/inventory/Gemini_Generated_Image_n5nkmfn5nkmfn5nk.jpeg` |
| 370.7 KiB | `dist/products/TT-HVAC-003.jpeg` |
| 370.7 KiB | `public/inventory/Gemini_Generated_Image_n5nkmfn5nkmfn5nk.jpeg` |
| 370.7 KiB | `public/products/TT-HVAC-003.jpeg` |
| 368.8 KiB | `dist/inventory/indoor split.jpeg` |
| 368.8 KiB | `dist/products/TT-HVAC-001.jpeg` |
| 368.8 KiB | `public/inventory/indoor split.jpeg` |
| 368.8 KiB | `public/products/TT-HVAC-001.jpeg` |
- **File-type/search result:** no confidently removable source component, page, library, stylesheet, or dependency was identified by static import searches. No spreadsheets, Office documents, archives, design files, videos, logs, `.DS_Store`, or `Thumbs.db` candidates were identified in the scan. Runtime-generated paths/database references may not appear in static searches.
- Exact duplicate image pairs (same bytes; **check references before consolidating**): `public/inventory/2f746883-f382-4548-8f71-1623e0e8b563.webp` ↔ `public/products/TT-HVAC-007.webp` (70,314 B); `394317a9-2349-4fa9-9142-74d2e8621751.webp` ↔ `TT-HVAC-008.webp` (84,336 B); `618b88cc-fa32-4165-a264-676e7368c93d.webp` ↔ `TT-HVAC-005.webp` (101,372 B); `c93ecf74-a213-4530-9eb8-b0c5ead807e2.webp` ↔ `TT-HVAC-006.webp` (52,534 B); `CeilingCassete.webp` ↔ `TT-HVAC-009.webp` (85,498 B); `Gemini_Generated_Image_8xntfp8xntfp8xnt (1).jpeg` ↔ `TT-HVAC-011.jpeg` (377,364 B); `Gemini_Generated_Image_8xntfp8xntfp8xnt.jpeg` ↔ `TT-HVAC-002.jpeg` (460,700 B); `Gemini_Generated_Image_n5nkmfn5nkmfn5nk (2).jpeg` ↔ `TT-HVAC-004.jpeg` (386,373 B); `Gemini_Generated_Image_n5nkmfn5nkmfn5nk (3).jpeg` ↔ `TT-HVAC-012.jpeg` (435,299 B); `Gemini_Generated_Image_n5nkmfn5nkmfn5nk.jpeg` ↔ `TT-HVAC-003.jpeg` (379,551 B); `indoor split.jpeg` ↔ `TT-HVAC-001.jpeg` (377,604 B); `StandingAC.webp` ↔ `TT-HVAC-010.webp` (64,464 B). All pairs are under `public/inventory/` and `public/products/`.

### 3.7 Functionality and error handling

- **FUNC-01 — LOW — `src/components/EnquiryCart.tsx`.** `npm run check`/build reports the deprecated `document.execCommand` hint. Replace it with the Clipboard API and an accessible fallback.
- Empty catalogue results retain the empty state; home shelf caps results at three and orders featured first; product shelf handles loading/error states with `LoadError`. The home shelf's no-image case renders a product-name placeholder. Requests use a 12-second timeout. These are source-code observations, not production network tests.
- Cart local-storage operations are wrapped in a safe helper; cookie-notice storage reads/writes are try/caught. The cookie notice is informational and does not gate scripts/trackers. No advertising or analytics tracker was found in the reviewed source paths.
- Enquiry form paths include client validation, Turnstile verification, a server schema, a submission limit, and a WhatsApp fallback. EmailJS reports failure in the dialog while WhatsApp remains available. The Edge Function’s count-query fail-open is SEC-02.

### 3.8 Accessibility and mobile

- **A11Y-01 — MEDIUM — `src/layouts/Base.astro`; `src/components/catalogue/ProductShelf.tsx`.** Base renders the page `<main>` and ProductShelf renders another nested `<main>`, creating invalid landmark structure. Change the shelf wrapper to a section/div.
- **A11Y-02 — LOW — `src/components/catalogue/ProductShelf.tsx`; `src/components/CurvedMenu.tsx`.** Filter controls are compact and menu icon controls are 40px, below the recommended 44px target. Increase target size and spacing.
- **A11Y-03 — LOW — `src/pages/products/[slug].astro`.** An empty product `alt_text` is preserved by nullish coalescing, producing empty alt for a non-decorative product image. Use `alt_text || product.name`.
- **A11Y-04 — LOW — `src/components/catalogue/ProductDetail.tsx`.** Gallery thumbnails have `role="tab"` but no arrow-key/roving-tabindex behavior. Implement the tab keyboard pattern or use normal buttons.
- **A11Y-05 — LOW — `src/styles/global.css`; `src/pages/products/[slug].astro`.** Global horizontal overflow is hidden while long product names/SKUs/specifications may be unbroken, so content can be clipped. Allow wrapping/shrinking and test with long values.
- Shared focus styles, labels, skip link, native dialog use, and reduced-motion handling are present in source. Actual contrast ratios, screen-reader/keyboard behavior, and 320/375/768/1280px horizontal overflow were not measured.

## 4. Safe delete and check-first lists

No deletion was performed.

### Safe to remove when no build/dev process is using them

| Path | Size | Why |
|---|---:|---|
| `.wrangler/` | 13.00 MiB | Generated local Cloudflare worker/cache/state data |
| `dist/` | 10.08 MiB | Reproducible build output |
| `.astro/` | 0.01 MiB | Generated Astro cache/types |
| **Total potential space** | **23.09 MiB** | Regenerable output only; do not remove while a process needs it |

### Check first; not safe to delete based on this audit alone

| Path/item | Size / potential | Why check first |
|---|---:|---|
| `public/brand/og-default.jpg` | 1,085.4 KiB | No source reference found, but external/build references were not ruled out; SEO default currently points elsewhere |
| 12 duplicate image pairs listed in §3.6 | About 2.80 MiB if one copy per pair is removed | Both paths may be referenced by catalogue data or runtime callers |
| `SEO NEW FOR THURSTECH.txt` | 55.0 KiB | Text/document candidate; purpose and active use not established |
| `reference/AUDIT-batch0.md` | Included in `reference/` (0.34 MiB total) | Reference/notes file; ownership and intended retention not established |
| Other images in `public/` and `src/assets/` | `public/` 7.18 MiB; `src/assets/` 0.02 MiB | No complete dynamic/database/external reference graph; do not infer unused from search absence |

No confidently unused imported components, pages, libraries, styles, or package dependencies were identified. No source-file safe-delete list is recommended.

## 5. NOT CHECKED

- Live Supabase table/view list, RLS/grants/storage policies, and deployed migration history, except the previously verified missing `catalogue_products.created_at` column and its `42703` error.
- Which migrations other than the confirmed view discrepancy are applied; deployed schemas may differ from the migration-defined matrix.
- Production Edge Function environment/origin allow-list, deployed rate-limit behavior, live cron job status, and EmailJS origin/template restrictions and quotas.
- Production Cloudflare header behavior and deployed secret state/rotation.
- Individual npm advisory packages and `npm outdated`; only `npm audit` severity totals were retained. No dependency graph tool was run.
- Exact page title/description lengths, canonical/social values in production, automated one-H1/heading-order results, schema validation, broken-link crawling, and live sitemap/robots contents.
- Product image intrinsic dimensions and display-size comparisons, complete hero preload/fetch-priority behavior, font-display values, and measured mobile LCP/CLS/TBT.
- Real viewport overflow at 320px, 375px, 768px, and 1280px; contrast ratios; screen-reader and real keyboard testing.
- Full runtime behavior of empty/one/no-image/slow/failing product catalogue against production services. Source paths were inspected; no production browser/network test was performed.
- Per-page console output and `localStorage` usage outside the reviewed cart and cookie-notice helpers (including admin theme/splash behavior).
- Complete static/dynamic unused-asset references and external references. The 12 image pairs are hash-verified duplicates; their caller necessity is not established.

## Verification performed

- `npm run build` completed successfully; it includes `astro check`.
- Build emitted the `document.execCommand` deprecation hint and warned that sitemap integration was disabled because `PUBLIC_SITE_URL` was missing/local.
- `npm audit` reported 21 advisories (5 critical, 7 high, 7 moderate, 2 low).
- Build output measured: 133 files, 10,572,830 bytes; JS 575,434 bytes; CSS 71,063 bytes.
