create or replace function public.save_staff_shift(
  p_tenant_id uuid, p_staff_id uuid, p_starts_at timestamptz, p_ends_at timestamptz,
  p_breaks jsonb, p_shift_id uuid default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_shift_id uuid;
begin
  if not exists (
    select 1 from public.tenant_memberships
    where tenant_id = p_tenant_id and profile_id = auth.uid() and role in ('owner', 'admin')
  ) then raise insufficient_privilege;
  end if;
  if not exists (
    select 1 from public.staff_members where tenant_id = p_tenant_id and id = p_staff_id and active
  ) then raise no_data_found;
  end if;
  if p_starts_at is null or p_ends_at is null or p_starts_at >= p_ends_at
    or jsonb_typeof(p_breaks) is distinct from 'array' then raise sqlstate '22023';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_breaks) as b(starts_at timestamptz, ends_at timestamptz)
    where b.starts_at is null or b.ends_at is null
      or b.starts_at >= b.ends_at or b.starts_at < p_starts_at or b.ends_at > p_ends_at
  ) then raise sqlstate '22023';
  end if;

  if p_shift_id is null then
    insert into public.shifts (tenant_id, staff_id, starts_at, ends_at)
    values (p_tenant_id, p_staff_id, p_starts_at, p_ends_at) returning id into v_shift_id;
  else
    update public.shifts set starts_at = p_starts_at, ends_at = p_ends_at
    where tenant_id = p_tenant_id and staff_id = p_staff_id and id = p_shift_id
    returning id into v_shift_id;
    if v_shift_id is null then raise no_data_found; end if;
  end if;

  delete from public.breaks where tenant_id = p_tenant_id and shift_id = v_shift_id;
  insert into public.breaks (tenant_id, shift_id, starts_at, ends_at)
  select p_tenant_id, v_shift_id, b.starts_at, b.ends_at
  from jsonb_to_recordset(p_breaks) as b(starts_at timestamptz, ends_at timestamptz);
  return v_shift_id;
end;
$$;

revoke all on function public.save_staff_shift(uuid, uuid, timestamptz, timestamptz, jsonb, uuid)
  from public, anon, authenticated;
grant execute on function public.save_staff_shift(uuid, uuid, timestamptz, timestamptz, jsonb, uuid)
  to authenticated;
