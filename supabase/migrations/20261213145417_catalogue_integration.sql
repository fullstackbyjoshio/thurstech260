-- THURSTECH shelf catalogue integration for the existing products schema.
alter table public.products
  add column if not exists model_number text,
  add column if not exists short_description text,
  add column if not exists warranty text,
  add column if not exists display_size text not null default 'M',
  add column if not exists sort_order integer not null default 0,
  add column if not exists images jsonb not null default '[]'::jsonb;

do $$ begin
  alter table public.products add constraint products_display_size_chk
    check (display_size in ('S','M','L','XL'));
exception when duplicate_object then null; end $$;

insert into public.categories (name, slug, description, sort_order)
values
  ('Indoor Split Units','indoor-split-units','Indoor air-handler units',1),
  ('Outdoor Condensers','outdoor-condensers','Outdoor split-system condenser units',2),
  ('Smart Controls & Thermostats','smart-controls-thermostats','Smart HVAC controls and thermostats',3),
  ('Heating & Furnaces','heating-furnaces','Heating and furnace equipment',4),
  ('Heat Pumps','heat-pumps','All-season heat pump equipment',5),
  ('Air Filtration & Purification','air-filtration-purification','Whole-home air filtration and purification',6)
on conflict (slug) do update set name = excluded.name, description = excluded.description;

insert into public.products (
  sku, slug, category_id, name, description, short_description, pricing_type, price,
  availability_mode, stock_qty, reorder_level, display_size, sort_order, specs, is_featured, is_active, images
)
select v.sku, v.slug, c.id, v.name, v.description, v.short_description, 'fixed_price', v.price,
       'normal', v.qty, 3, v.size, v.sort_order, v.specs, v.featured, true, v.images
from (values
  ('TT-HVAC-001','tt-hvac-001-15hp-inverter-wall-mounted-split-indoor-air-handler','indoor-split-units',
   '1.5HP Inverter Wall-Mounted Split Indoor Air Handler','Inverter wall-mounted split indoor air handler.',
   'Efficient inverter split indoor unit.',285000,20,'M',1,
   '[{"label":"Horsepower","value":"1.5","unit":"HP","group":"Performance"},{"label":"Technology","value":"Inverter","group":"Performance"},{"label":"Installation type","value":"Wall-mounted","group":"Installation"},{"label":"System","value":"Split indoor unit","group":"Installation"}]'::jsonb,
   true,'["/products/TT-HVAC-001.jpeg"]'::jsonb),
  ('TT-HVAC-002','tt-hvac-002-20hp-split-system-outdoor-condenser-unit','outdoor-condensers',
   '2.0HP Split-System Air Conditioner Outdoor Condenser Unit','2.0HP split-system outdoor condenser unit.',
   'High-capacity outdoor condenser.',420000,20,'L',2,
   '[{"label":"Horsepower","value":"2.0","unit":"HP","group":"Performance"},{"label":"System","value":"Split-system outdoor condenser","group":"Installation"}]'::jsonb,
   false,'["/products/TT-HVAC-002.jpeg"]'::jsonb),
  ('TT-HVAC-003','tt-hvac-003-wifi-programmable-digital-hvac-wall-thermostat','smart-controls-thermostats',
   'Wi-Fi Programmable Digital HVAC Wall Thermostat','Wi-Fi programmable digital HVAC wall thermostat.',
   'Smart programmable wall control.',85000,10,'S',3,
   '[{"label":"Connectivity","value":"Wi-Fi","group":"Controls"},{"label":"Control","value":"Programmable digital","group":"Controls"},{"label":"Installation type","value":"Wall-mounted","group":"Installation"}]'::jsonb,
   false,'["/products/TT-HVAC-003.jpeg"]'::jsonb),
  ('TT-HVAC-004','tt-hvac-004-high-efficiency-dual-stage-gas-furnace-cabinet','heating-furnaces',
   'High-Efficiency Dual-Stage Gas Furnace Cabinet','High-efficiency dual-stage gas furnace cabinet.',
   'Dual-stage gas heating cabinet.',1150000,20,'XL',4,
   '[{"label":"Heating stages","value":"Dual-stage","group":"Performance"},{"label":"Fuel","value":"Gas","group":"Performance"},{"label":"Efficiency","value":"High-efficiency","group":"Performance"}]'::jsonb,
   false,'["/products/TT-HVAC-004.jpeg"]'::jsonb),
  ('TT-HVAC-005','tt-hvac-005-all-season-inverter-outdoor-heat-pump-unit','heat-pumps',
   'All-Season Inverter Outdoor Heat Pump Unit','All-season inverter outdoor heat pump unit.',
   'Inverter heat pump for year-round comfort.',1350000,20,'L',5,
   '[{"label":"Technology","value":"Inverter","group":"Performance"},{"label":"Operating mode","value":"All-season heating and cooling","group":"Performance"},{"label":"Installation type","value":"Outdoor unit","group":"Installation"}]'::jsonb,
   false,'["/products/TT-HVAC-005.webp"]'::jsonb),
  ('TT-HVAC-006','tt-hvac-006-whole-home-ducted-hepa-air-purifier-filtration-unit','air-filtration-purification',
   'Whole-Home Ducted HEPA Air Purifier & Filtration Unit','Whole-home ducted HEPA air purifier and filtration unit.',
   'Ducted HEPA filtration for the whole home.',480000,20,'M',6,
   '[{"label":"Filtration","value":"HEPA","group":"Performance"},{"label":"Installation type","value":"Ducted","group":"Installation"},{"label":"Coverage","value":"Whole-home","group":"Coverage"}]'::jsonb,
   false,'["/products/TT-HVAC-006.webp"]'::jsonb)
) as v(sku,slug,cat,name,description,short_description,price,qty,size,sort_order,specs,featured,images)
join public.categories c on c.slug = v.cat
on conflict (sku) do update set
  category_id = excluded.category_id,
  name = excluded.name,
  description = excluded.description,
  short_description = excluded.short_description,
  pricing_type = 'fixed_price',
  price = excluded.price,
  availability_mode = 'normal',
  stock_qty = excluded.stock_qty,
  display_size = excluded.display_size,
  sort_order = excluded.sort_order,
  specs = excluded.specs,
  is_featured = excluded.is_featured,
  is_active = true,
  images = excluded.images;

create or replace view public.catalogue_products
with (security_invoker = true) as
select p.id, p.sku, p.slug, p.name, b.name as brand, c.name as category,
       p.model_number, p.price, p.pricing_type as price_mode,
       p.stock_qty as quantity, p.availability_mode as availability,
       p.display_size, p.is_featured as featured, p.sort_order,
       p.short_description, p.description, p.warranty, p.specs, p.images
from public.products p
left join public.brands b on b.id = p.brand_id
join public.categories c on c.id = p.category_id
where p.is_active = true and p.availability_mode <> 'discontinued';

grant select on public.catalogue_products to anon, authenticated;

create table if not exists public.catalogue_version (
  id integer primary key default 1 check (id = 1),
  bumped_at timestamptz not null default now()
);
insert into public.catalogue_version (id) values (1) on conflict do nothing;
alter table public.catalogue_version enable row level security;
drop policy if exists "public can read catalogue version" on public.catalogue_version;
create policy "public can read catalogue version" on public.catalogue_version
  for select to anon, authenticated using (true);
revoke all on public.catalogue_version from anon, authenticated;
grant select on public.catalogue_version to anon, authenticated;

create or replace function public.bump_catalogue_version()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.catalogue_version set bumped_at = now() where id = 1;
  return null;
end $$;
drop trigger if exists inventory_bump_catalogue on public.products;
create trigger inventory_bump_catalogue after insert or update or delete on public.products
  for each statement execute function public.bump_catalogue_version();

do $$ begin
  alter publication supabase_realtime add table public.catalogue_version;
exception when duplicate_object then null; end $$;