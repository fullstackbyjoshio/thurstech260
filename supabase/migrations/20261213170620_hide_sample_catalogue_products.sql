-- Keep seeded examples in admin, but exclude them from the public product view.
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
where p.is_active = true
  and p.availability_mode <> 'discontinued'
  and p.name not ilike '[SAMPLE]%';

grant select on public.catalogue_products to anon, authenticated;