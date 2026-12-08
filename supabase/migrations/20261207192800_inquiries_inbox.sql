-- storefront inquiries inbox: status tracking, internal notes, and hardened operational rls.
-- leaves insert policy and text-length checks untouched so server-only insert migrations stay independent.

begin;

alter table public.inquiries
  add column if not exists status text not null default 'unread'
    check (status in ('unread', 'read', 'resolved')),
  add column if not exists read_at timestamptz,
  add column if not exists resolved_at timestamptz,
  add column if not exists internal_note text not null default ''
    check (char_length(internal_note) <= 2000);

create index if not exists inquiries_tenant_status_created_idx
  on public.inquiries (tenant_id, status, created_at desc);

alter table public.inquiries enable row level security;

drop policy if exists inquiries_select_tenant_member on public.inquiries;
drop policy if exists inquiries_modify_tenant_member on public.inquiries;
drop policy if exists inquiries_select_operational on public.inquiries;
drop policy if exists inquiries_update_operational on public.inquiries;

create policy inquiries_select_operational
  on public.inquiries
  for select
  to authenticated
  using (
    public.is_platform_admin()
    or exists (
      select 1
      from public.tenant_memberships tm
      where tm.tenant_id = inquiries.tenant_id
        and tm.profile_id = auth.uid()
        and tm.role in ('owner', 'admin', 'receptionist')
    )
    or exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.tenant_id = inquiries.tenant_id
        and p.role in ('owner', 'admin', 'receptionist')
    )
  );

create policy inquiries_update_operational
  on public.inquiries
  for update
  to authenticated
  using (
    public.is_platform_admin()
    or (
      exists (
        select 1
        from public.tenants t
        where t.id = inquiries.tenant_id
          and t.status = 'active'
      )
      and (
        exists (
          select 1
          from public.tenant_memberships tm
          where tm.tenant_id = inquiries.tenant_id
            and tm.profile_id = auth.uid()
            and tm.role in ('owner', 'admin', 'receptionist')
        )
        or exists (
          select 1
          from public.profiles p
          where p.id = auth.uid()
            and p.tenant_id = inquiries.tenant_id
            and p.role in ('owner', 'admin', 'receptionist')
        )
      )
    )
  )
  with check (
    public.is_platform_admin()
    or (
      exists (
        select 1
        from public.tenants t
        where t.id = inquiries.tenant_id
          and t.status = 'active'
      )
      and (
        exists (
          select 1
          from public.tenant_memberships tm
          where tm.tenant_id = inquiries.tenant_id
            and tm.profile_id = auth.uid()
            and tm.role in ('owner', 'admin', 'receptionist')
        )
        or exists (
          select 1
          from public.profiles p
          where p.id = auth.uid()
            and p.tenant_id = inquiries.tenant_id
            and p.role in ('owner', 'admin', 'receptionist')
        )
      )
    )
  );

-- prevent anon reads, client deletes, and tampering with submitted customer fields
revoke select on public.inquiries from anon;
revoke delete on public.inquiries from authenticated;
revoke update on public.inquiries from authenticated;
grant select on public.inquiries to authenticated;
grant update (status, read_at, resolved_at, internal_note) on public.inquiries to authenticated;

commit;
