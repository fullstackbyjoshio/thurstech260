-- THURSTECH catalogue: extend the EXISTING inventory table (no second product table).
-- ASSUMPTION: the inventory table is public.inventory with columns id, sku, category, name,
-- unit_price, quantity. If yours differ, change the names in section 1 (UPDATE statements),
-- section 3 (the view) and nowhere else. Run in a Supabase SQL editor or via `supabase db reset`.

-- 1. New optional columns. Existing rows keep working and stay published.
alter table public.inventory
  add column if not exists slug              text,
  add column if not exists brand             text,
  add column if not exists model_number      text,
  add column if not exists short_description text,
  add column if not exists description       text,
  add column if not exists price_mode        text    not null default 'fixed',
  add column if not exists availability      text    not null default 'available',
  add column if not exists display_size      text    not null default 'M',
  add column if not exists featured          boolean not null default false,
  add column if not exists published         boolean not null default true,
  add column if not exists sort_order        integer not null default 0,
  add column if not exists warranty          text,
  add column if not exists images            jsonb   not null default '[]'::jsonb,  -- ["/products/TT-HVAC-001.jpeg", ...]
  add column if not exists specs             jsonb   not null default '[]'::jsonb;  -- [{"label":"Horsepower","value":"1.5","unit":"HP","group":"Performance"}]

do $$ begin
  alter table public.inventory add constraint inventory_price_mode_chk  check (price_mode in ('fixed','quote'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.inventory add constraint inventory_availability_chk check (availability in ('available','out_of_stock','discontinued'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.inventory add constraint inventory_display_size_chk check (display_size in ('S','M','L','XL'));
exception when duplicate_object then null; end $$;

-- Slug is generated from the name when the admin leaves it empty.
create or replace function public.inventory_default_slug() returns trigger language plpgsql as $$
begin
  if new.slug is null or new.slug = '' then
    new.slug := trim(both '-' from regexp_replace(lower(coalesce(new.sku, '') || '-' || coalesce(new.name, '')), '[^a-z0-9]+', '-', 'g'));
  end if;
  return new;
end $$;
drop trigger if exists inventory_default_slug_trg on public.inventory;
create trigger inventory_default_slug_trg before insert or update on public.inventory
  for each row execute function public.inventory_default_slug();
update public.inventory set slug = null where slug is null;  -- fires the trigger for existing rows
create unique index if not exists inventory_slug_key on public.inventory (slug);

-- 2. Names, categories, prices and quantities come from Thurstech_HVAC_Product_SKU_Pricing.xlsx.
-- Brand is left empty on purpose: the spreadsheet has no brand column. Fill it in the admin.
update public.inventory set name='1.5HP Inverter Wall-Mounted Split Indoor Air Handler', category='Indoor Split Units',
  unit_price=285000, display_size='M', sort_order=1, images='["/products/TT-HVAC-001.jpeg"]',
  specs='[{"label":"Horsepower","value":"1.5","unit":"HP","group":"Performance"},{"label":"Technology","value":"Inverter","group":"Performance"},{"label":"Installation type","value":"Wall-mounted","group":"Installation"},{"label":"System","value":"Split indoor unit","group":"Installation"}]'
  where sku='TT-HVAC-001';
update public.inventory set name='2.0HP Split-System Air Conditioner Outdoor Condenser Unit', category='Outdoor Condensers',
  unit_price=420000, display_size='L', sort_order=2, images='["/products/TT-HVAC-002.jpeg"]',
  specs='[{"label":"Horsepower","value":"2.0","unit":"HP","group":"Performance"},{"label":"System","value":"Split-system outdoor condenser","group":"Installation"}]'
  where sku='TT-HVAC-002';
update public.inventory set name='Wi-Fi Programmable Digital HVAC Wall Thermostat', category='Smart Controls & Thermostats',
  unit_price=85000, display_size='S', sort_order=3, images='["/products/TT-HVAC-003.jpeg"]',
  specs='[{"label":"Connectivity","value":"Wi-Fi"},{"label":"Control","value":"Programmable digital"},{"label":"Installation type","value":"Wall-mounted"}]'
  where sku='TT-HVAC-003';
update public.inventory set name='High-Efficiency Dual-Stage Gas Furnace Cabinet', category='Heating & Furnaces',
  unit_price=1150000, display_size='XL', sort_order=4, images='["/products/TT-HVAC-004.jpeg"]',
  specs='[{"label":"Heating stages","value":"Dual-stage"},{"label":"Fuel","value":"Gas"},{"label":"Efficiency","value":"High-efficiency"}]'
  where sku='TT-HVAC-004';
update public.inventory set name='All-Season Inverter Outdoor Heat Pump Unit', category='Heat Pumps',
  unit_price=1350000, display_size='L', sort_order=5, images='["/products/TT-HVAC-005.webp"]',
  specs='[{"label":"Technology","value":"Inverter"},{"label":"Operating mode","value":"All-season heating and cooling"},{"label":"Installation type","value":"Outdoor unit"}]'
  where sku='TT-HVAC-005';
update public.inventory set name='Whole-Home Ducted HEPA Air Purifier & Filtration Unit', category='Air Filtration & Purification',
  unit_price=480000, display_size='M', sort_order=6, images='["/products/TT-HVAC-006.webp"]',
  specs='[{"label":"Filtration","value":"HEPA"},{"label":"Installation type","value":"Ducted"},{"label":"Coverage","value":"Whole-home"}]'
  where sku='TT-HVAC-006';

-- 3. Public view: only safe columns, only published, never discontinued. Cost and notes are not exposed.
create or replace view public.catalogue_products with (security_invoker = false) as
  select id, sku, slug, name, brand, category, model_number,
         unit_price as price, price_mode, quantity, availability, display_size,
         featured, sort_order, short_description, description, warranty, images, specs
  from public.inventory
  where published = true and availability <> 'discontinued';
grant select on public.catalogue_products to anon, authenticated;

-- 4. "Appears immediately": a one-row table the public page listens to. Any inventory change bumps it.
create table if not exists public.catalogue_version (
  id int primary key default 1 check (id = 1),
  bumped_at timestamptz not null default now()
);
insert into public.catalogue_version (id) values (1) on conflict do nothing;
alter table public.catalogue_version enable row level security;
drop policy if exists "public can read catalogue version" on public.catalogue_version;
create policy "public can read catalogue version" on public.catalogue_version for select to anon, authenticated using (true);

create or replace function public.bump_catalogue_version() returns trigger language plpgsql security definer set search_path = public as $$
begin update public.catalogue_version set bumped_at = now() where id = 1; return null; end $$;
drop trigger if exists inventory_bump_catalogue on public.inventory;
create trigger inventory_bump_catalogue after insert or update or delete on public.inventory
  for each statement execute function public.bump_catalogue_version();

do $$ begin
  alter publication supabase_realtime add table public.catalogue_version;
exception when duplicate_object then null; end $$;
