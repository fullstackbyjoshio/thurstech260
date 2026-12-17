-- Anonymise all expired enquiries and requests regardless of their current status.
create or replace function public.anonymize_expired_pii() returns integer
language plpgsql security definer set search_path = public as $$
declare n1 int; n2 int;
begin
  update public.enquiries set customer_name = 'REDACTED', phone_e164 = 'REDACTED', email = null, notes = null,
         city = 'REDACTED', client_ip_hash = null, anonymized_at = now()
   where expires_at < now() and anonymized_at is null;
  get diagnostics n1 = row_count;
  update public.requests set customer_name = 'REDACTED', phone_e164 = 'REDACTED', email = null, company = null,
         location = 'REDACTED', description = 'REDACTED', client_ip_hash = null, anonymized_at = now()
   where expires_at < now() and anonymized_at is null;
  get diagnostics n2 = row_count;
  return n1 + n2;
end $$;