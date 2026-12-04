create or replace function public.save_weekly_staff_shifts(p_tenant_id uuid, p_staff_id uuid, p_shifts jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_shift record;
  v_id uuid;
  v_saved uuid := p_staff_id;
begin
  if not exists (
    select 1 from public.tenant_memberships
    where tenant_id = p_tenant_id and profile_id = auth.uid() and role in ('owner', 'admin')
  ) then raise insufficient_privilege;
  end if;
  if jsonb_typeof(p_shifts) is distinct from 'array' then raise sqlstate '22023'; end if;
  if jsonb_array_length(p_shifts) not between 1 and 84 then raise sqlstate '22023'; end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_tenant_id::text || ':' || p_staff_id::text, 0));
  if not exists (
    select 1 from public.staff_members where tenant_id = p_tenant_id and id = p_staff_id and active
  ) then raise no_data_found;
  end if;

  for v_shift in
    select * from jsonb_to_recordset(p_shifts) as entry(
      id uuid, starts_at timestamptz, ends_at timestamptz, original_start timestamptz,
      original_end timestamptz, breaks jsonb, remove boolean
    ) order by remove desc nulls last, starts_at
  loop
    if v_shift.remove then
      delete from public.shifts
      where tenant_id = p_tenant_id and staff_id = p_staff_id
        and starts_at = v_shift.starts_at and ends_at = v_shift.ends_at;
      continue;
    end if;

    v_id := v_shift.id;
    if v_id is null then
      select id into v_id from public.shifts
      where tenant_id = p_tenant_id and staff_id = p_staff_id
        and (
          (starts_at = v_shift.original_start and (v_shift.original_end is null or ends_at = v_shift.original_end))
          or (starts_at = v_shift.starts_at and ends_at = v_shift.ends_at)
        )
      order by (starts_at = v_shift.original_start and ends_at = v_shift.original_end) desc nulls last, id
      limit 1;
    end if;
    if exists (
      select 1 from public.shifts
      where tenant_id = p_tenant_id and staff_id = p_staff_id and id is distinct from v_id
        and starts_at < v_shift.ends_at and ends_at > v_shift.starts_at
    ) then raise exclusion_violation;
    end if;
    v_saved := public.save_staff_shift(p_tenant_id, p_staff_id, v_shift.starts_at, v_shift.ends_at, v_shift.breaks, v_id);
  end loop;
  return v_saved;
end;
$$;
