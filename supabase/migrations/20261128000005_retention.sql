-- NDPA 2023 retention: anonymise PII on won/closed enquiries & requests once expires_at (12 months) has passed.
create or replace function public.anonymize_expired_pii() returns integer
language plpgsql security definer set search_path = public as $$
declare n1 int; n2 int;
begin
  update public.enquiries set customer_name = 'REDACTED', phone_e164 = 'REDACTED', email = null, notes = null,
         city = 'REDACTED', client_ip_hash = null, anonymized_at = now()
   where status in ('won','closed') and expires_at < now() and anonymized_at is null;
  get diagnostics n1 = row_count;
  update public.requests set customer_name = 'REDACTED', phone_e164 = 'REDACTED', email = null, company = null,
         location = 'REDACTED', description = 'REDACTED', client_ip_hash = null, anonymized_at = now()
   where status in ('won','closed') and expires_at < now() and anonymized_at is null;
  get diagnostics n2 = row_count;
  return n1 + n2;
end $$;
revoke execute on function public.anonymize_expired_pii() from public, anon, authenticated;
grant execute on function public.anonymize_expired_pii() to service_role;

-- Weekly job (Sundays 02:00 UTC). Skips quietly if pg_cron is unavailable (enable it in Dashboard > Database > Extensions).
do $$ begin
  create extension if not exists pg_cron;
  perform cron.schedule('anonymize-expired-pii', '0 2 * * 0', 'select public.anonymize_expired_pii()');
exception when others then
  raise notice 'pg_cron not scheduled: %. Enable pg_cron and re-run this migration.', sqlerrm;
end $$;
