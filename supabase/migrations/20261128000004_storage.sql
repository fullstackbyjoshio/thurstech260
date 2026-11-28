-- Buckets: public read, staff-only write, 2 MB cap, image MIME allow-list (Blueprint §D)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('product-images','product-images', true, 2097152, array['image/webp','image/jpeg','image/png']),
  ('project-images','project-images', true, 2097152, array['image/webp','image/jpeg','image/png'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

do $$ declare b text; begin
  foreach b in array array['product-images','project-images'] loop
    execute format('drop policy if exists %I on storage.objects', b || ' staff insert');
    execute format('create policy %I on storage.objects for insert to authenticated with check (bucket_id = %L and public.is_staff())', b || ' staff insert', b);
    execute format('drop policy if exists %I on storage.objects', b || ' staff update');
    execute format('create policy %I on storage.objects for update to authenticated using (bucket_id = %L and public.is_staff())', b || ' staff update', b);
    execute format('drop policy if exists %I on storage.objects', b || ' staff delete');
    execute format('create policy %I on storage.objects for delete to authenticated using (bucket_id = %L and public.is_staff())', b || ' staff delete', b);
  end loop;
end $$;
