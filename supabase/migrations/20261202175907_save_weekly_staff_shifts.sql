create or replace function public.save_weekly_staff_shifts(p_tenant_id uuid, p_staff_id uuid, p_shifts jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_shift record;
  v_id uuid;
begin
  if not exists (
    select 1 from public.tenant_memberships
    where tenant_id = p_tenant_id and profile_id = auth.uid() and role in ('owner', 'admin')
  ) then raise insufficient_privilege;
  end if;
  if jsonb_typeof(p_shifts) is distinct from 'array' then raise sqlstate '22023'; end if;
  if jsonb_array_length(p_shifts) not between 1 and 84 then raise sqlstate '22023'; end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_tenant_id::text || ':' || p_staff_id::text, 0));
  for v_shift in
    select * from jsonb_to_recordset(p_shifts) as entry(
      id uuid, starts_at timestamptz, ends_at timestamptz, original_start timestamptz, breaks jsonb
    ) order by starts_at
  loop
    v_id := v_shift.id;
    if v_id is null then
      select id into v_id from public.shifts
      where tenant_id = p_tenant_id and staff_id = p_staff_id
        and starts_at in (v_shift.starts_at, v_shift.original_start)
      order by (starts_at = v_shift.original_start) desc, id
      limit 1;
    end if;
    if exists (
      select 1 from public.shifts
      where tenant_id = p_tenant_id and staff_id = p_staff_id and id is distinct from v_id
        and starts_at < v_shift.ends_at and ends_at > v_shift.starts_at
    ) then raise exclusion_violation;
    end if;
    v_id := public.save_staff_shift(p_tenant_id, p_staff_id, v_shift.starts_at, v_shift.ends_at, v_shift.breaks, v_id);
  end loop;
  return v_id;
end;
$$;

revoke all on function public.save_weekly_staff_shifts(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.save_weekly_staff_shifts(uuid, uuid, jsonb) to authenticated;
