# Task for the VS Code agent: integrate the THURSTECH shelf catalogue

I have already written the catalogue code. It is in the folder `thurstech-catalogue/` next to this file. **Your job is to integrate it into this website, make it match the site's existing theme and fonts, wire it to the existing inventory, and verify it.** Do not rewrite it from scratch, and do not redesign it. The design must stay exactly: a warm wall, white floating shelves, products standing on a shared baseline, name and price under the shelf, no cards.

Known stack (from package.json): Astro 5 with React islands, Tailwind 3, `lucide-react`, `@supabase/supabase-js`, zod, Cloudflare Pages, fonts DM Serif Display and Inter, an existing `submit-enquiry` Supabase edge function, and an admin dashboard with an inventory module. Do not add dependencies. No `motion` library is needed.

## What is in the folder

| File | Purpose |
| --- | --- |
| `supabase/migrations/20261213000000_catalogue.sql` | Extends the EXISTING inventory table with brand, images, specs and other fields, updates the six SKUs to the exact names, categories and prices from the Excel file, creates the safe public view `catalogue_products`, and a `catalogue_version` row for instant updates |
| `src/lib/catalogue/*` | Types, naira and stock formatting, WhatsApp link, Supabase fetch and subscribe, enquiry submit, preview seed data |
| `src/components/catalogue/ProductShelf.tsx` | The shelf page: filters, search, shelves, loading, empty and error states, URL state |
| `src/components/catalogue/ProductDetail.tsx` | The product detail view: shelf-to-detail transition, gallery, Request a quote form, WhatsApp, structured specs |
| `src/components/catalogue/catalogue.css` | Design tokens (colours and fonts) |
| `src/components/admin/SpecsEditor.tsx` | Admin control for structured specifications |
| `src/pages/catalogue.astro` | Page wrapper |
| `scripts/rename-product-images.ps1` | Renames the product photos to SKU filenames |

## Steps

### 1. Inspect first, then report briefly
- Find the existing layout component, global styles, Tailwind config (colours, fonts, container width, border radius), the nav links, and the page that currently shows products or services.
- Find the existing admin inventory module, the inventory table name and columns, the Supabase client, the existing `submit-enquiry` function and its zod schema, and the site's WhatsApp number (search for `wa.me`, `whatsapp`, `phone`).
- Report what you found before changing code.

### 2. Make it match the website's current theme and fonts
- Open `catalogue.css` and map every `--cat-*` token to the site's real design tokens. Use the site's own background neutral, text colours, border colour, primary button colour and body and heading fonts. If the site already defines CSS variables or Tailwind theme colours, reference those instead of the hardcoded hex values. Keep the layout and structure unchanged.
- If the site's pages use a different max width, header offset or section padding, adjust the page wrapper so the catalogue sits correctly under the site header and above the footer.
- Replace the heading and body font families with the site's actual classes or variables if they differ from DM Serif Display and Inter.
- Replace hardcoded `/contact` in the empty state with the site's real contact route.

### 3. Place the files
- Copy the folder contents into the project at the same relative paths, merging with the existing structure. Use the real layout import in `catalogue.astro`, and the site's existing products route if one exists (replace the old catalogue UI, remove code used only by it, keep everything else working). Add or update the nav link if needed.
- If the project already has a Supabase client, delete `src/lib/catalogue/client.ts` and import the existing client instead.
- Add `PUBLIC_WHATSAPP_NUMBER` to the env files and docs if the site has no WhatsApp setting. Otherwise read the existing one in `ProductDetail.tsx`.

### 4. Database
- Open the migration and check the inventory table name and column names against the real schema (it assumes `public.inventory` with `id, sku, category, name, unit_price, quantity`). Fix names in the migration if they differ. Keep the migration additive: it must not lose or alter existing rows.
- Product names, categories, prices and quantities for the six SKUs must match the Excel file exactly:

| SKU | Category | Product name | Price (NGN) | Qty |
| --- | --- | --- | --- | --- |
| TT-HVAC-001 | Indoor Split Units | 1.5HP Inverter Wall-Mounted Split Indoor Air Handler | 285,000 | 20 |
| TT-HVAC-002 | Outdoor Condensers | 2.0HP Split-System Air Conditioner Outdoor Condenser Unit | 420,000 | 20 |
| TT-HVAC-003 | Smart Controls & Thermostats | Wi-Fi Programmable Digital HVAC Wall Thermostat | 85,000 | 10 |
| TT-HVAC-004 | Heating & Furnaces | High-Efficiency Dual-Stage Gas Furnace Cabinet | 1,150,000 | 20 |
| TT-HVAC-005 | Heat Pumps | All-Season Inverter Outdoor Heat Pump Unit | 1,350,000 | 20 |
| TT-HVAC-006 | Air Filtration & Purification | Whole-Home Ducted HEPA Air Purifier & Filtration Unit | 480,000 | 20 |

  Where the existing database has different names for these items, the migration's `UPDATE` statements rename them to the names above. Quantities are not changed by the migration, so check the quantities match, especially TT-HVAC-003 at 10, which shows "Almost sold out". Stock status is derived (10 or fewer = "Almost sold out"), never stored.
- Apply it locally (`npm run db:reset` or `supabase db push`, whichever fits this project), and tell me exactly what I must run on the live Supabase project. Confirm that `anon` can read `catalogue_products` and `catalogue_version` but cannot read the raw inventory table or any cost data. Check existing RLS policies and the existing `tests/rls-security.test.ts` still pass, and extend it to cover the new view.

### 5. Product images
The photos are in `public/products/` (copy them there if not already). Run or adapt `scripts/rename-product-images.ps1`. The mapping is my best visual guess, so **open each image and confirm it matches its product**. In particular, check the two outdoor units (TT-HVAC-002 and TT-HVAC-005) and the two cabinet-style units (TT-HVAC-004 and the purifier TT-HVAC-006), and swap if wrong. Original filenames and what they show:

| Original file | Looks like | Mapped to |
| --- | --- | --- |
| `indoor split.jpeg` | wall-mounted split indoor unit | TT-HVAC-001 |
| `Gemini_Generated_Image_8xntfp8xnt.jpeg` | outdoor condenser | TT-HVAC-002 |
| `Gemini_Generated_Image_n5nkmfn5nk.jpeg` | black round Wi-Fi thermostat | TT-HVAC-003 |
| `Gemini_Generated_Image_n5nkmfn5nk (2).jpeg` | tall cabinet unit | TT-HVAC-004 |
| `618b88cc-fa32-4165-a264-676e7368c93d.webp` | outdoor unit with twin fans | TT-HVAC-005 |
| `c93ecf74-a213-4530-9eb8-b0c5ead807e2.webp` | white portable purifier-style unit | TT-HVAC-006 |
| `2f746883-f382-4548-8f71-1623e0e8b563.webp` (air curtain), `394317a9-2349-4fa9-9142-74d2e8621751.webp` (copper pipes), `CeilingCassette.webp`, `StandingAC.webp`, `Gemini_Generated_Image_8xntfp8xnt (1).jpeg`, `Gemini_Generated_Image_n5nkmfn5nk (3).jpeg` | extra images | **Not in the Excel file, so no product, price or SKU exists for them.** Leave them in the folder, do not invent products. They can be attached later from the admin. Report them to me. |

If the product images have a light grey or white background, `mix-blend-multiply` blends them into the wall. If a background looks visibly different from the wall colour, tell me instead of editing the images.

### 6. Admin dashboard
- Extend the existing inventory add and edit form, using the admin's own form components and styling: brand (free text with suggestions from existing brands), model number, short and long description, price mode (fixed or request a quote), availability, display size (S, M, L, XL), featured, published, sort order, warranty, multiple images (upload to the existing storage approach, reorder, set the first as primary, alt text optional), and the **specifications** using `SpecsEditor.tsx`.
- Server-side authorisation and input validation must use the project's existing approach.
- The brand list on the public page is built from the data, so a new brand typed in the admin appears automatically as a filter. Do not hardcode brands.
- After saving, confirm the public page shows the change within a second or two through the `catalogue_version` subscription, and on window focus. If realtime is not enabled on the project, tell me how to enable it.

### 7. Quote form
Align `submitEnquiry` in `src/lib/catalogue/data.ts` with the real `submit-enquiry` function schema (field names, required fields, any source or honeypot field). The form must save the enquiry the same way the site's contact form does, with the product name, SKU, model and quantity included.

### 8. Verify
Run `npm run check`, `npm run lint`, `npm run build` and the tests. Fix anything that fails. Then run the site and check, with real screenshots or notes:
- Desktop, tablet and mobile widths (360, 768, 1280): shelves, filters, detail view.
- Open and close a product: it travels from the shelf and returns to the same spot; Escape works; focus returns.
- Brand and category filters, search, deep link `?p=<slug>`, Back button.
- Request a quote end to end, and the WhatsApp message content.
- Reduced motion, keyboard-only use, image failure placeholder, loading and empty states.
- Add a product in the admin, then unpublish it, and watch the public page.

### 9. Final report
Tell me: what you found, every file added or changed, the exact SQL I must run on the live project, the environment variables to set, which images you mapped and any you were unsure about, the extra images with no product, which brands and specs I still need to fill in the admin, and anything you chose not to do and why.

## Rules
- Keep the visual design. Only change colours, fonts and spacing to match the existing site theme.
- Keep existing website functionality working.
- Reuse existing components, helpers and conventions. No new dependencies, no second product table, no hardcoded brands or categories.
- Never expose cost, drafts or discontinued products to the public.
