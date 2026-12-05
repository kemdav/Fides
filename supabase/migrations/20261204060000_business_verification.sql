begin;

create table if not exists public.verification_document_types (
  document_type text primary key,
  group_code    text not null check (group_code in ('invoicing_bir', 'public_storefront', 'staff_health')),
  sort_order    integer not null default 0
);

insert into public.verification_document_types (document_type, group_code, sort_order) values
  ('authority_to_print', 'invoicing_bir', 1),
  ('service_invoices', 'invoicing_bir', 2),
  ('books_of_accounts', 'invoicing_bir', 3),
  ('proof_of_address', 'public_storefront', 1),
  ('barangay_clearance', 'public_storefront', 2),
  ('community_tax', 'public_storefront', 3),
  ('zoning_clearance', 'public_storefront', 4),
  ('fire_safety', 'public_storefront', 5),
  ('health_cards', 'staff_health', 1),
  ('pathogen_training', 'staff_health', 2)
on conflict (document_type) do update
set group_code = excluded.group_code, sort_order = excluded.sort_order;

create table if not exists public.merchant_verification_documents (
  id               uuid primary key default gen_random_uuid(),
  tenant_id        uuid not null references public.tenants (id) on delete cascade,
  document_type    text not null references public.verification_document_types (document_type),
  group_code       text not null check (group_code in ('invoicing_bir', 'public_storefront', 'staff_health')),
  file_name        text not null check (char_length(file_name) between 1 and 255),
  storage_path     text not null unique,
  mime_type        text not null check (mime_type in ('application/pdf', 'image/jpeg', 'image/png')),
  size_bytes       bigint not null check (size_bytes > 0 and size_bytes <= 52428800),
  status           text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  rejection_reason text,
  uploaded_by      uuid references auth.users (id) on delete set null,
  reviewed_by      uuid references auth.users (id) on delete set null,
  reviewed_at      timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (tenant_id, document_type),
  check (status <> 'rejected' or char_length(btrim(coalesce(rejection_reason, ''))) > 0)
);

create index if not exists merchant_verification_documents_status_idx
  on public.merchant_verification_documents (status, updated_at desc);

create table if not exists public.tenant_capabilities (
  tenant_id  uuid not null references public.tenants (id) on delete cascade,
  capability text not null check (capability in ('invoicing_bir', 'public_storefront', 'staff_health')),
  enabled_by uuid references auth.users (id) on delete set null,
  enabled_at timestamptz not null default now(),
  primary key (tenant_id, capability)
);

drop trigger if exists set_updated_at on public.merchant_verification_documents;
create trigger set_updated_at before update on public.merchant_verification_documents
  for each row execute function public.set_updated_at();

create or replace function public.enforce_capability_documents()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (
    select 1
    from public.verification_document_types t
    where t.group_code = new.capability
      and not exists (
        select 1 from public.merchant_verification_documents d
        where d.tenant_id = new.tenant_id
          and d.document_type = t.document_type
          and d.status = 'approved'
      )
  ) then
    raise exception 'documents_not_approved' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_capability_documents on public.tenant_capabilities;
create trigger enforce_capability_documents before insert or update on public.tenant_capabilities
  for each row execute function public.enforce_capability_documents();

create or replace function public.relock_capability()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' or new.status <> 'approved' then
    delete from public.tenant_capabilities c
    where c.tenant_id = old.tenant_id and c.capability = old.group_code;
  end if;
  return coalesce(new, old);
end;
$$;

revoke all on function public.relock_capability() from public, anon, authenticated;

drop trigger if exists relock_capability on public.merchant_verification_documents;
create trigger relock_capability after update or delete on public.merchant_verification_documents
  for each row execute function public.relock_capability();

alter table public.verification_document_types enable row level security;
alter table public.merchant_verification_documents enable row level security;
alter table public.tenant_capabilities enable row level security;

revoke all on public.verification_document_types from anon, authenticated;
revoke all on public.merchant_verification_documents from anon, authenticated;
revoke all on public.tenant_capabilities from anon, authenticated;
grant select on public.verification_document_types to authenticated;
grant select on public.merchant_verification_documents to authenticated;
grant select on public.tenant_capabilities to authenticated;

drop policy if exists verification_types_select on public.verification_document_types;
create policy verification_types_select on public.verification_document_types
  for select to authenticated using (true);

drop policy if exists merchant_documents_select on public.merchant_verification_documents;
create policy merchant_documents_select on public.merchant_verification_documents
  for select to authenticated
  using (
    exists (
      select 1 from public.tenant_memberships m
      where m.tenant_id = merchant_verification_documents.tenant_id
        and m.profile_id = (select auth.uid())
    )
    or (select public.is_platform_admin())
  );

drop policy if exists tenant_capabilities_select on public.tenant_capabilities;
create policy tenant_capabilities_select on public.tenant_capabilities
  for select to authenticated
  using (
    exists (
      select 1 from public.tenant_memberships m
      where m.tenant_id = tenant_capabilities.tenant_id
        and m.profile_id = (select auth.uid())
    )
    or (select public.is_platform_admin())
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'merchant-verification-documents',
  'merchant-verification-documents',
  false,
  52428800,
  array['application/pdf', 'image/jpeg', 'image/png']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

commit;
