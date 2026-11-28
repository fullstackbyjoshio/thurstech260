-- RLS on EVERY table. Default-deny: strip all grants, then add the minimum back.
do $$ declare t text; begin
  foreach t in array array['staff','categories','brands','products','product_images','stock_movements','enquiries',
                           'enquiry_items','requests','projects','project_images','site_settings','audit_log'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- Anonymous: read-only catalogue + allow-listed settings
grant select on public.categories, public.brands, public.products, public.product_images,
               public.projects, public.project_images, public.site_settings to anon;
-- Staff (authenticated): policies below restrict to is_staff()/is_owner()
grant select, insert, update, delete on public.categories, public.brands, public.products, public.product_images,
               public.projects, public.project_images to authenticated;
grant select on public.site_settings, public.staff, public.stock_movements, public.audit_log,
               public.enquiries, public.enquiry_items, public.requests to authenticated;
grant insert, update, delete on public.site_settings, public.staff to authenticated;   -- owner-only via policy
grant update (status) on public.enquiries, public.requests to authenticated;            -- status only

-- Public catalogue read
drop policy if exists anon_read on public.categories;
create policy anon_read on public.categories for select to anon, authenticated using (is_active);
drop policy if exists anon_read on public.brands;
create policy anon_read on public.brands for select to anon, authenticated using (is_active);
drop policy if exists anon_read on public.products;
create policy anon_read on public.products for select to anon, authenticated using (is_active);
drop policy if exists anon_read on public.product_images;
create policy anon_read on public.product_images for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and p.is_active));
drop policy if exists anon_read on public.projects;
create policy anon_read on public.projects for select to anon, authenticated using (is_published);
drop policy if exists anon_read on public.project_images;
create policy anon_read on public.project_images for select to anon, authenticated
  using (exists (select 1 from public.projects p where p.id = project_id and p.is_published));
drop policy if exists anon_read_public on public.site_settings;
create policy anon_read_public on public.site_settings for select to anon, authenticated using (is_public);

-- Staff full access to content tables
do $$ declare t text; begin
  foreach t in array array['categories','brands','products','product_images','projects','project_images'] loop
    execute format('drop policy if exists staff_all on public.%I', t);
    execute format('create policy staff_all on public.%I for all to authenticated using (public.is_staff()) with check (public.is_staff())', t);
  end loop;
end $$;

-- site_settings: staff read all, owner writes
drop policy if exists staff_read on public.site_settings;
create policy staff_read on public.site_settings for select to authenticated using (public.is_staff());
drop policy if exists owner_write on public.site_settings;
create policy owner_write on public.site_settings for all to authenticated using (public.is_owner()) with check (public.is_owner());

-- staff table: own row readable, owner manages (no self-promotion for non-owners: they have no write policy)
drop policy if exists own_or_owner_read on public.staff;
create policy own_or_owner_read on public.staff for select to authenticated using (user_id = auth.uid() or public.is_owner());
drop policy if exists owner_manage on public.staff;
create policy owner_manage on public.staff for all to authenticated using (public.is_owner()) with check (public.is_owner());

-- Enquiries / items / requests: staff read; status-only update; NO anon access; inserts only via service role
do $$ declare t text; begin
  foreach t in array array['enquiries','enquiry_items','requests'] loop
    execute format('drop policy if exists staff_read on public.%I', t);
    execute format('create policy staff_read on public.%I for select to authenticated using (public.is_staff())', t);
  end loop;
end $$;
drop policy if exists staff_update_status on public.enquiries;
create policy staff_update_status on public.enquiries for update to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists staff_update_status on public.requests;
create policy staff_update_status on public.requests for update to authenticated using (public.is_staff()) with check (public.is_staff());

-- Ledger + audit: staff read stock history, owner reads audit. Writes only inside SECURITY DEFINER functions.
drop policy if exists staff_read on public.stock_movements;
create policy staff_read on public.stock_movements for select to authenticated using (public.is_staff());
drop policy if exists owner_read on public.audit_log;
create policy owner_read on public.audit_log for select to authenticated using (public.is_owner());
