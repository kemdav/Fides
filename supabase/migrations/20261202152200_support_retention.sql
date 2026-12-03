-- contact messages hold names and email addresses, so they are not kept forever:
-- answered or archived messages go after a year, anything else after two.

begin;

create or replace function public.purge_support_messages()
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_deleted integer;
begin
  delete from public.support_messages
   where (status in ('answered', 'archived') and coalesce(handled_at, created_at) < now() - interval '12 months')
      or created_at < now() - interval '24 months';
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function public.purge_support_messages() from public, anon, authenticated;
grant execute on function public.purge_support_messages() to service_role;

-- every day, early in the morning in Manila
select cron.schedule('purge-support-messages', '20 19 * * *', $job$select public.purge_support_messages()$job$);

commit;
