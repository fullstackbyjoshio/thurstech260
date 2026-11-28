-- Seed: business inputs supplied by the owner + STARTER structure. No prices or addresses are invented.
insert into public.site_settings (key, value, is_public) values
  ('business_name',  '"THURSTECH Nigeria Limited"', true),
  ('rc_number',      '"RC 1577031"', true),
  ('slogan',         '"WE SELL. WE INSTALL. WE SERVICE."', true),
  ('phones',         '["08034060091","08175578322"]', true),
  ('email',          '"thurstechnigltd@gmail.com"', true),
  ('whatsapp_number','"2348034060091"', true)   -- ASSUMPTION: confirm official WhatsApp number (U-02)
on conflict (key) do update set value = excluded.value, is_public = excluded.is_public;

insert into public.categories (name, slug, description, sort_order) values
  ('Air Conditioners','air-conditioners','Residential and commercial air conditioners',1),
  ('Commercial & Industrial HVAC','commercial-industrial-hvac','Equipment for commercial and industrial cooling and ventilation',2),
  ('Refrigerators & Freezers','refrigerators-freezers',null,3),
  ('Televisions','televisions',null,4),
  ('Washing Machines','washing-machines',null,5),
  ('Accessories','accessories',null,6)
on conflict (slug) do nothing;

-- SAMPLE products so the UI renders on first run. All are quote-only (no invented prices).
-- DELETE OR REPLACE THESE BEFORE LAUNCH (no initial inventory list was supplied: U-08).
insert into public.products (sku, slug, category_id, name, description, pricing_type, stock_qty, reorder_level, is_featured)
select v.sku, v.slug, c.id, v.name, 'Sample listing. Replace with a real product from the admin panel.', 'quote_only', v.qty, 3, v.feat
from (values
  ('SAMPLE-AC-001','sample-split-air-conditioner','air-conditioners','[SAMPLE] Split Air Conditioner',10,true),
  ('SAMPLE-HV-001','sample-commercial-hvac-unit','commercial-industrial-hvac','[SAMPLE] Commercial HVAC Unit',2,true),
  ('SAMPLE-RF-001','sample-refrigerator','refrigerators-freezers','[SAMPLE] Refrigerator',0,false),
  ('SAMPLE-TV-001','sample-television','televisions','[SAMPLE] Television',5,false)
) as v(sku, slug, cat, name, qty, feat)
join public.categories c on c.slug = v.cat
on conflict (sku) do nothing;
