-- Add six visually identified THURSTECH catalogue products.
-- Quote-only items use pre_order because availability is confirmed during quotation.

insert into public.categories (name, slug, description, sort_order)
values
  ('Air Curtains', 'air-curtains', 'Overdoor air curtain equipment', 7),
  ('HVAC Installation Accessories', 'hvac-installation-accessories', 'HVAC installation lines, fittings and mounting accessories', 8),
  ('Floor-Standing Air Conditioners', 'floor-standing-air-conditioners', 'Floor-standing air conditioning units', 9),
  ('Air Handling Units', 'air-handling-units', 'Ducted and cabinet-style indoor air-handling equipment', 10)
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description;

insert into public.products (
  sku, slug, category_id, name, short_description, description,
  pricing_type, price, availability_mode, stock_qty, reorder_level,
  display_size, sort_order, specs, is_featured, is_active, images
)
select v.sku, v.slug, c.id, v.name, v.short_description, v.description,
       'quote_only', null, 'pre_order', 0, 0,
       v.display_size, v.sort_order, v.specs, false, true, v.images
from (values
  (
    'TT-HVAC-007',
    'tt-hvac-007-air-curtain',
    'air-curtains',
    'Commercial Overhead Air Curtain',
    'Overhead air curtain unit.',
    'A horizontal overhead air curtain for entrance and doorway airflow control.',
    'M',
    7,
    '[{"label":"Mounting type","value":"Overhead","group":"Installation"},{"label":"Product type","value":"Air curtain","group":"General"}]'::jsonb,
    '["/products/TT-HVAC-007.webp"]'::jsonb
  ),
  (
    'TT-HVAC-008',
    'tt-hvac-008-copper-pipe-fittings-installation-kit',
    'hvac-installation-accessories',
    'Copper Pipe, Fittings and Mounting Installation Kit',
    'Copper HVAC pipe and fitting installation kit.',
    'A visible installation set comprising insulated copper lines, brass fittings and wall mounting brackets.',
    'S',
    8,
    '[{"label":"Included components","value":"Insulated copper lines, brass fittings and mounting brackets","group":"Contents"}]'::jsonb,
    '["/products/TT-HVAC-008.webp"]'::jsonb
  ),
  (
    'TT-HVAC-009',
    'tt-hvac-009-ceiling-cassette-air-conditioner',
    'indoor-split-units',
    'Ceiling Cassette Air Conditioner',
    'Ceiling-mounted cassette air-conditioning unit.',
    'A ceiling cassette indoor air-conditioning unit with a square recessed grille.',
    'M',
    9,
    '[{"label":"Mounting type","value":"Ceiling cassette","group":"Installation"},{"label":"Airflow design","value":"Four-sided recessed grille","group":"General"}]'::jsonb,
    '["/products/TT-HVAC-009.webp"]'::jsonb
  ),
  (
    'TT-HVAC-010',
    'tt-hvac-010-floor-standing-air-conditioner',
    'floor-standing-air-conditioners',
    'Floor-Standing Air Conditioner',
    'Tall floor-standing air-conditioning unit.',
    'A tall floor-standing indoor air-conditioning unit with upper and lower ventilation grilles.',
    'XL',
    10,
    '[{"label":"Mounting type","value":"Floor-standing","group":"Installation"},{"label":"Product type","value":"Indoor air conditioner","group":"General"}]'::jsonb,
    '["/products/TT-HVAC-010.webp"]'::jsonb
  ),
  (
    'TT-HVAC-011',
    'tt-hvac-011-ducted-indoor-air-handler-cabinet',
    'air-handling-units',
    'Ducted Indoor Air-Handler Cabinet',
    'Cabinet-style ducted indoor air-handling unit.',
    'An enclosed metal cabinet-style indoor air-handling unit with top and bottom duct connections.',
    'XL',
    11,
    '[{"label":"Cabinet type","value":"Enclosed indoor unit","group":"General"},{"label":"Duct connections","value":"Top and bottom","group":"Installation"},{"label":"Door","value":"Front access door","group":"General"}]'::jsonb,
    '["/products/TT-HVAC-011.jpeg"]'::jsonb
  ),
  (
    'TT-HVAC-012',
    'tt-hvac-012-single-fan-outdoor-condenser-unit',
    'outdoor-condensers',
    'Single-Fan Outdoor Condenser Unit',
    'Outdoor condenser with one visible fan.',
    'A square outdoor condenser unit with a single visible large fan and copper service connections.',
    'L',
    12,
    '[{"label":"Fan count","value":"Single visible fan","group":"General"},{"label":"Installation type","value":"Outdoor unit","group":"Installation"}]'::jsonb,
    '["/products/TT-HVAC-012.jpeg"]'::jsonb
  )
) as v(sku, slug, cat, name, short_description, description, display_size, sort_order, specs, images)
join public.categories c on c.slug = v.cat
on conflict (sku) do update set
  slug = excluded.slug,
  category_id = excluded.category_id,
  name = excluded.name,
  short_description = excluded.short_description,
  description = excluded.description,
  pricing_type = 'quote_only',
  price = null,
  availability_mode = 'pre_order',
  stock_qty = 0,
  reorder_level = 0,
  display_size = excluded.display_size,
  sort_order = excluded.sort_order,
  specs = excluded.specs,
  is_featured = excluded.is_featured,
  is_active = true,
  images = excluded.images;