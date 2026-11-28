-- Helpers, triggers, RPCs. Every function explicitly revokes the default PUBLIC/anon execute.

-- Non-recursive role helpers (SECURITY DEFINER bypasses RLS on staff)
create or replace function public.get_staff_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.staff where user_id = auth.uid() and is_active
$$;
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.staff where user_id = auth.uid() and is_active)
$$;
create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.staff where user_id = auth.uid() and is_active and role = 'owner')
$$;
revoke execute on function public.get_staff_role(), public.is_staff(), public.is_owner() from public, anon;
grant execute on function public.get_staff_role(), public.is_staff(), public.is_owner() to authenticated, service_role;

create or replace function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists products_updated_at on public.products;
create trigger products_updated_at before update on public.products for each row execute function public.set_updated_at();
drop trigger if exists projects_updated_at on public.projects;
create trigger projects_updated_at before update on public.projects for each row execute function public.set_updated_at();

-- Append-only guard (applies to every role, including service_role)
create or replace function public.prevent_mutation() returns trigger language plpgsql as $$
begin raise exception '% is append-only', tg_table_name using errcode = '42501'; end $$;
drop trigger if exists stock_movements_append_only on public.stock_movements;
create trigger stock_movements_append_only before update or delete on public.stock_movements for each row execute function public.prevent_mutation();
drop trigger if exists audit_log_append_only on public.audit_log;
create trigger audit_log_append_only before update or delete on public.audit_log for each row execute function public.prevent_mutation();

-- Generic audit trigger (records changed column names + values; no enquiry PII tables use it)
create or replace function public.audit_row_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_old jsonb; v_new jsonb; v_diff jsonb; v_row jsonb;
begin
  if tg_op = 'UPDATE' then
    v_old := to_jsonb(old) - 'search' - 'updated_at'; v_new := to_jsonb(new) - 'search' - 'updated_at';
    if tg_table_name = 'products' then v_old := v_old - 'stock_qty'; v_new := v_new - 'stock_qty'; end if; -- stock is audited by the RPC
    if v_old = v_new then return new; end if;
    select jsonb_object_agg(k, jsonb_build_object('from', v_old->k, 'to', v_new->k)) into v_diff
      from jsonb_object_keys(v_new) k where v_new->k is distinct from v_old->k;
    v_row := to_jsonb(new);
  elsif tg_op = 'INSERT' then v_row := to_jsonb(new); v_diff := '{}'::jsonb;
  else v_row := to_jsonb(old); v_diff := '{}'::jsonb; end if;
  insert into public.audit_log(actor_id, action, target_table, target_id, diff_summary)
  values (auth.uid(), tg_op, tg_table_name, coalesce(v_row->>'id', v_row->>'user_id', v_row->>'key'), v_diff);
  return coalesce(new, old);
end $$;
revoke execute on function public.audit_row_change() from public, anon, authenticated;

do $$ declare t text; begin
  foreach t in array array['products','categories','brands','projects','site_settings','staff'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_audit', t);
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.audit_row_change()', t || '_audit', t);
  end loop;
end $$;

-- Enquiry status changes (no PII in the log)
create or replace function public.audit_enquiry_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    insert into public.audit_log(actor_id, action, target_table, target_id, diff_summary)
    values (auth.uid(), 'STATUS', tg_table_name, new.id::text, jsonb_build_object('from', old.status, 'to', new.status, 'ref', new.reference_code));
  end if; return new;
end $$;
revoke execute on function public.audit_enquiry_status() from public, anon, authenticated;
drop trigger if exists enquiries_status_audit on public.enquiries;
create trigger enquiries_status_audit after update on public.enquiries for each row execute function public.audit_enquiry_status();
drop trigger if exists requests_status_audit on public.requests;
create trigger requests_status_audit after update on public.requests for each row execute function public.audit_enquiry_status();

-- Transactional stock adjustment: row lock, no negative stock, ledger + audit in ONE transaction
create or replace function public.adjust_product_stock(p_product_id uuid, p_delta integer, p_reason text)
returns public.products language plpgsql security definer set search_path = public as $$
declare v_prod public.products%rowtype; v_new integer;
begin
  if not public.is_staff() then raise exception 'not authorized' using errcode = '42501'; end if;
  if p_delta is null or p_delta = 0 then raise exception 'delta must be a non-zero integer'; end if;
  if p_reason is null or length(trim(p_reason)) < 3 then raise exception 'a reason is required'; end if;
  select * into v_prod from public.products where id = p_product_id for update;
  if not found then raise exception 'product not found'; end if;
  v_new := v_prod.stock_qty + p_delta;
  if v_new < 0 then raise exception 'insufficient stock (% available)', v_prod.stock_qty using errcode = '23514'; end if;
  update public.products set stock_qty = v_new where id = p_product_id returning * into v_prod;
  insert into public.stock_movements(product_id, delta, qty_before, qty_after, reason, staff_id)
  values (p_product_id, p_delta, v_new - p_delta, v_new, trim(p_reason), auth.uid());
  insert into public.audit_log(actor_id, action, target_table, target_id, diff_summary)
  values (auth.uid(), 'STOCK_ADJUST', 'products', p_product_id::text,
          jsonb_build_object('delta', p_delta, 'qty_before', v_new - p_delta, 'qty_after', v_new, 'reason', trim(p_reason)));
  return v_prod;
end $$;
revoke execute on function public.adjust_product_stock(uuid, integer, text) from public, anon;
grant execute on function public.adjust_product_stock(uuid, integer, text) to authenticated;

-- Reference code TT-YYYYMMDD-XXXX (Africa/Lagos date, unambiguous alphabet). Service role only.
create or replace function public.gen_reference_code(p_prefix text default 'TT') returns text
language plpgsql security definer set search_path = public as $$
declare alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; code text; i int; tries int := 0;
begin
  loop
    code := p_prefix || '-' || to_char(now() at time zone 'Africa/Lagos', 'YYYYMMDD') || '-';
    for i in 1..4 loop code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1); end loop;
    exit when not exists (select 1 from public.enquiries where reference_code = code)
          and not exists (select 1 from public.requests where reference_code = code);
    tries := tries + 1; if tries > 20 then raise exception 'could not generate reference'; end if;
  end loop;
  return code;
end $$;
revoke execute on function public.gen_reference_code(text) from public, anon, authenticated;
grant execute on function public.gen_reference_code(text) to service_role;

-- Atomic enquiry + items insert (called ONLY by the submit-enquiry Edge Function with the service role)
create or replace function public.create_enquiry(
  p_idempotency_key uuid, p_reference text, p_customer_name text, p_phone text, p_email text,
  p_state text, p_city text, p_notes text, p_ip_hash text, p_items jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  insert into public.enquiries(reference_code, idempotency_key, customer_name, phone_e164, email, state, city, notes, client_ip_hash, consent_recorded_at)
  values (p_reference, p_idempotency_key, p_customer_name, p_phone, nullif(p_email,''), p_state, p_city, nullif(p_notes,''), p_ip_hash, now())
  returning id into v_id;
  insert into public.enquiry_items(enquiry_id, product_id, sku_snapshot, name_snapshot, quantity, price_snapshot)
  select v_id, (x->>'product_id')::uuid, x->>'sku', x->>'name', (x->>'quantity')::int, nullif(x->>'unit_price','')::numeric
  from jsonb_array_elements(p_items) x;
  return v_id;
exception when unique_violation then
  select id into v_id from public.enquiries where idempotency_key = p_idempotency_key;
  if v_id is null then raise; end if;   -- reference collision: caller retries with a new code
  return v_id;
end $$;
revoke execute on function public.create_enquiry(uuid,text,text,text,text,text,text,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.create_enquiry(uuid,text,text,text,text,text,text,text,text,jsonb) to service_role;
