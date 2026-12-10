-- ============================================================
-- Fides: uploads that were never sent get deleted
--
-- Registration and the application update page upload to staged/ before the
-- form is sent. A form that is never sent leaves identity documents behind.
-- The database only names them: files are removed through the storage api.
-- ============================================================

begin;

create or replace function public.abandoned_uploads(p_limit integer default 100)
returns setof text
language sql
stable
security invoker
set search_path = ''
as $$
  select o.name
    from storage.objects o
   where o.bucket_id = 'application-documents'
     and o.name like 'staged/%'
     and o.created_at < now() - interval '24 hours'
   order by o.created_at
   limit least(greatest(p_limit, 1), 1000)
$$;

revoke all on function public.abandoned_uploads(integer) from public, anon, authenticated;
grant execute on function public.abandoned_uploads(integer) to service_role;

-- the scheduled job now also wakes the app when there is something to delete
create or replace function public.call_mail_sender()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  -- the app is only woken when something is waiting
  if not exists (select 1 from public.notification_outbox o where o.status = 'pending' and o.next_attempt_at <= now())
     and not exists (select 1 from public.mail_outbox m where m.status = 'pending' and m.next_attempt_at <= now())
     and not exists (select 1 from public.abandoned_uploads(1)) then
    return null;
  end if;

  select s.decrypted_secret into v_url from vault.decrypted_secrets s where s.name = 'mail_sender_url';
  select s.decrypted_secret into v_secret from vault.decrypted_secrets s where s.name = 'mail_sender_secret';
  if v_url is null or v_secret is null then
    return null;
  end if;

  return net.http_get(
    url := v_url,
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret),
    timeout_milliseconds := 60000
  );
end;
$$;

commit;

notify pgrst, 'reload schema';
