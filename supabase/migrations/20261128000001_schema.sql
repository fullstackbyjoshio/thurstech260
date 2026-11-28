-- THURSTECH schema v1 (idempotent). Money = NGN numeric(12,2). Times = timestamptz (UTC).
create extension if not exists pgcrypto;

create table if not exists public.staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role text not null check (role in ('owner','staff')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null, slug text not null unique, description text,
  is_active boolean not null default true, sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists public.brands (
  id uuid primary key default gen_random_uuid(),
  name text not null, slug text not null unique, logo_path text, description text,
  is_active boolean not null default true, sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists categories_active_sort on public.categories (is_active, sort_order);
create index if not exists brands_active_sort on public.brands (is_active, sort_order);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique,
  slug text not null unique,
  category_id uuid references public.categories(id) on delete set null,
  brand_id uuid references public.brands(id) on delete set null,
  name text not null,
  description text,
  pricing_type text not null default 'quote_only' check (pricing_type in ('fixed_price','quote_only')),
  price numeric(12,2) check (price is null or price >= 0),
  availability_mode text not null default 'normal' check (availability_mode in ('normal','pre_order','discontinued')),
  stock_qty integer not null default 0 check (stock_qty >= 0),
  reorder_level integer not null default 0 check (reorder_level >= 0),
  specs jsonb not null default '{}'::jsonb,
  is_featured boolean not null default false,
  is_active boolean not null default true,
  search tsvector generated always as (
    to_tsvector('simple', coalesce(name,'') || ' ' || coalesce(sku,'') || ' ' || coalesce(description,''))
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint fixed_price_requires_price check (pricing_type <> 'fixed_price' or price is not null)
);
create index if not exists products_search_gin on public.products using gin (search);
create index if not exists products_active_featured on public.products (is_active, is_featured);
create index if not exists products_category on public.products (category_id);
create index if not exists products_brand on public.products (brand_id);

create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  storage_path text not null, alt_text text, width int, height int, sort_order int not null default 0
);
create index if not exists product_images_product on public.product_images (product_id, sort_order);

-- Append-only ledger (mutations blocked by trigger + no grants)
create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete restrict,
  delta integer not null, qty_before integer not null, qty_after integer not null check (qty_after >= 0),
  reason text not null, staff_id uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists stock_movements_product on public.stock_movements (product_id, created_at desc);

create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  reference_code text not null unique,
  idempotency_key uuid not null unique,
  customer_name text not null, phone_e164 text not null, email text,
  state text not null, city text not null, notes text,
  status text not null default 'new' check (status in ('new','contacted','quoted','won','closed')),
  client_ip_hash text,
  consent_recorded_at timestamptz not null,
  expires_at timestamptz not null default (now() + interval '12 months'),
  anonymized_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists enquiries_status_created on public.enquiries (status, created_at desc);
create index if not exists enquiries_ip_created on public.enquiries (client_ip_hash, created_at desc);
create index if not exists enquiries_expires on public.enquiries (expires_at);

create table if not exists public.enquiry_items (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references public.enquiries(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  sku_snapshot text not null, name_snapshot text not null,
  quantity integer not null check (quantity between 1 and 500),
  price_snapshot numeric(12,2) check (price_snapshot is null or price_snapshot >= 0)
);
create index if not exists enquiry_items_enquiry on public.enquiry_items (enquiry_id);

-- Merged service + quote requests (public form for these is a next step; table is ready)
create table if not exists public.requests (
  id uuid primary key default gen_random_uuid(),
  reference_code text not null unique,
  idempotency_key uuid not null unique,
  request_type text not null check (request_type in ('service','quote')),
  customer_name text not null, phone_e164 text not null, email text, company text,
  location text not null, description text not null,
  status text not null default 'new' check (status in ('new','contacted','quoted','won','closed')),
  client_ip_hash text,
  consent_recorded_at timestamptz not null,
  expires_at timestamptz not null default (now() + interval '12 months'),
  anonymized_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists requests_status_created on public.requests (status, created_at desc);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null, slug text not null unique, description text, location text,
  is_published boolean not null default false, sort_order int not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.project_images (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  storage_path text not null, alt_text text, sort_order int not null default 0
);

create table if not exists public.site_settings (
  key text primary key, value jsonb not null, is_public boolean not null default false,
  updated_by uuid references auth.users(id), updated_at timestamptz not null default now()
);

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid, action text not null, target_table text not null, target_id text,
  diff_summary jsonb, created_at timestamptz not null default now()
);
create index if not exists audit_log_created on public.audit_log (created_at desc);
