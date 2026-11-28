# THURSTECH Web — v1 foundation

Astro (static + SSR catalogue) · React islands (enquiry cart, `/admin`) · Tailwind · Zod · Supabase · Cloudflare Pages.
Built from *Architecture & Security Blueprint v2.0*. **Foundation only:** it has not been installed, built or run yet (see "Not yet verified").

## 1. Setup (Node 20+, Docker for local Supabase)
```bash
npm install
cp .env.example .env                       # then fill in the values
npm install -g supabase                    # or: npx supabase ...
supabase start                             # prints the local API URL + anon key -> put in .env
supabase db reset                          # applies supabase/migrations/* then supabase/seed.sql
cp supabase/functions/.env.example supabase/functions/.env.local
npm run fn:serve                           # Edge Function on :54321/functions/v1/submit-enquiry (separate terminal)
npm run dev                                # http://localhost:4321
```
Checks: `npm run check` (types) · `npm run lint` · `npm run test:rls` (needs `supabase start`) · `npm run build && npm run verify:build`.

## 2. Create the first owner
1. Supabase Studio (http://127.0.0.1:54323) → Authentication → Add user (email + 12+ char password).
2. Studio → SQL editor, run (replace the id/name):
```sql
insert into public.staff (user_id, full_name, role) values ('<auth user uuid>', 'Owner Name', 'owner');
```
3. Open `/admin/` and sign in. The owner is forced to enrol TOTP (authenticator app) on first login.

## 3. Production
```bash
supabase link --project-ref <ref>
supabase db push
supabase secrets set TURNSTILE_SECRET_KEY=... ALLOWED_ORIGINS=https://your-domain IP_HASH_SALT=$(openssl rand -hex 24)
npm run fn:deploy                          # deploys with --no-verify-jwt (public endpoint, guarded in code)
```
Cloudflare Pages: connect the GitHub repo, build command `npm run build`, output `dist`, and set the `PUBLIC_*` variables from `.env.example`.
Use **Supabase Pro** in production (Free pauses after 7 days idle, no backups). Create all accounts under company-owned email (Blueprint §O).

## 4. Before launch
- Delete the `[SAMPLE]` products in `seed.sql`/admin; add real products, brands, categories (U-06 to U-08).
- Confirm the official **WhatsApp number** (`PUBLIC_WHATSAPP_NUMBER`; defaults to 08034060091), domain, address/service area, hours.
- Have a Nigerian lawyer review `/privacy-policy/` and `/terms/` (templates). Enable `pg_cron` for the 12-month anonymisation job.
- Supabase Auth: disable signups (already in `config.toml` locally; also set in the hosted dashboard), enable TOTP MFA, 8h session timebox.

## 5. Layout
`src/lib/security-headers.ts` + `src/middleware.ts` (SSR headers) mirror `public/_headers` (static). Shared Zod schema: `supabase/functions/_shared/enquiry-schema.ts` (browser via `@shared`, Edge Function via `deno.json`).
Image convention: admin uploads `<product-id>/detail.webp` + `<product-id>/thumb.webp` to bucket `product-images`; `product_images.storage_path` stores the detail path.

## Known gaps / next steps
- Admin has login+MFA, inventory (stock RPC) and enquiry status. **Missing:** product/brand/category CRUD forms, image upload UI (resizer is in `src/lib/image-resize.ts`), requests screen, staff management.
- Service/quote **requests** table exists, but no public form or Edge Function path yet (Contact page uses call/WhatsApp/email).
- CSP keeps `'unsafe-inline'` for scripts (Astro island bootstrap). Tighten with hashes later.
- Brand/service/about copy is minimal; no address, hours, warranty or project content was supplied.
- Fonts: Inter 400/700 self-hosted via `@fontsource/inter` (Manrope omitted to save weight).

## Not yet verified
No network was available when this was generated, so `npm install`, `astro check`, the build, the SQL migrations and the RLS tests have **not been executed**. Expect to fix a few version/typing nits on first run; paste any errors back to continue.
