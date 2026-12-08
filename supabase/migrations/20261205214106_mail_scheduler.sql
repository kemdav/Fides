-- ============================================================
-- Fides: the database calls the mail sender every 5 minutes
--
-- Free, and it needs no outside scheduler. The address and the secret
-- live in Vault as mail_sender_url and mail_sender_secret. Until both
-- are saved, nothing is called.
-- ============================================================

begin;

create extension if not exists pg_cron;
create extension if not exists pg_net;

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
     and not exists (select 1 from public.mail_outbox m where m.status = 'pending' and m.next_attempt_at <= now()) then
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

revoke all on function public.call_mail_sender() from public, anon, authenticated;
grant execute on function public.call_mail_sender() to service_role;

select cron.schedule('send-mail', '*/5 * * * *', $job$select public.call_mail_sender()$job$);

commit;
