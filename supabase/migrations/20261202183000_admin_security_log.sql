-- sign-ins, sign-outs and changes to an administrator's own security go in the audit log too.

begin;

alter table public.admin_activity_log drop constraint if exists admin_activity_log_category_check;
alter table public.admin_activity_log
  add constraint admin_activity_log_category_check check (category in ('verification', 'account', 'pricing', 'billing', 'security'));

-- not about one business, so the row is filed under the platform
create or replace function public.log_admin_event(p_actor_id uuid, p_actor_name text, p_action text, p_reason text)
returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.admin_activity_log (application_id, business_name, actor, actor_id, action, category, before_value, after_value, reason)
  values (null, 'Fides platform', p_actor_name, p_actor_id, p_action, 'security', '', '', coalesce(p_reason, ''));
$$;

revoke all on function public.log_admin_event(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.log_admin_event(uuid, text, text, text) to service_role;

commit;
