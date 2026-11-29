-- ============================================================
-- Fides: ask an applicant to upload documents again
--
-- The applicant gets a private link (only its hash is stored) that works once and
-- expires. Server only: no client can read or write any of this.
-- ============================================================

begin;

alter table public.account_applications add column if not exists resubmitted_at timestamptz;

create table public.application_change_requests (
  id             uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.account_applications (id) on delete cascade,
  document_types text[] not null check (cardinality(document_types) > 0),
  note           text check (note is null or char_length(note) <= 500),
  token_hash     text not null unique,
  expires_at     timestamptz not null,
  used_at        timestamptz,
  requested_by   text not null,
  created_at     timestamptz not null default now()
);

-- one open request per application
create unique index application_change_requests_open_idx
  on public.application_change_requests (application_id) where used_at is null;

alter table public.application_change_requests enable row level security;
revoke all on public.application_change_requests from anon, authenticated;

create or replace function public.request_application_changes(
  p_application_id uuid,
  p_actor_id uuid,
  p_actor_name text,
  p_document_types text[],
  p_note text,
  p_token_hash text,
  p_expires_at timestamptz
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_app public.account_applications%rowtype;
  v_business text;
  v_labels text;
begin
  select * into v_app from public.account_applications where id = p_application_id for update;
  if not found then
    raise exception 'APPLICATION_NOT_FOUND';
  end if;
  if v_app.status <> 'pending' then
    raise exception 'APPLICATION_NOT_PENDING';
  end if;
  if exists (
    select 1 from unnest(p_document_types) as wanted
    where not exists (select 1 from public.document_types t where t.code = wanted)
  ) then
    raise exception 'DOCUMENT_UNKNOWN';
  end if;

  delete from public.application_change_requests where application_id = p_application_id and used_at is null;
  insert into public.application_change_requests
    (application_id, document_types, note, token_hash, expires_at, requested_by)
  values (p_application_id, p_document_types, p_note, p_token_hash, p_expires_at, p_actor_name);

  update public.account_applications
     set status = 'changes_requested', reviewed_at = now(), reviewed_by = p_actor_name, review_notes = p_note
   where id = p_application_id;

  select business_name into v_business from public.application_businesses where application_id = p_application_id;
  select string_agg(label, ', ' order by sort_order) into v_labels
    from public.document_types where code = any (p_document_types);

  insert into public.admin_activity_log
    (application_id, business_name, actor, actor_id, action, category, before_value, after_value, reason)
  values (
    p_application_id, coalesce(v_business, v_app.full_name), p_actor_name, p_actor_id,
    'Changes requested', 'verification', 'Pending', 'Changes requested',
    concat_ws('. ', 'Upload again: ' || v_labels, p_note)
  );
end;
$$;

-- a new link for the same request: the old one stops working. false when there is nothing to renew.
create or replace function public.renew_change_link(p_application_id uuid, p_token_hash text, p_expires_at timestamptz)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.application_change_requests r
     set token_hash = p_token_hash, expires_at = p_expires_at
    from public.account_applications a
   where r.application_id = p_application_id
     and r.used_at is null
     and a.id = r.application_id
     and a.status = 'changes_requested';
  return found;
end;
$$;

-- the applicant's upload: documents replaced, link used up, application back in the queue. all or nothing.
-- p_documents: [{document_type, file_name, storage_path, mime_type, size_bytes}]
create or replace function public.submit_application_changes(p_token_hash text, p_documents jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_request public.application_change_requests%rowtype;
  v_app public.account_applications%rowtype;
  v_business text;
  v_sent text[];
begin
  select * into v_request from public.application_change_requests
   where token_hash = p_token_hash and used_at is null and expires_at > now()
   for update;
  if not found then
    raise exception 'LINK_INVALID';
  end if;

  select * into v_app from public.account_applications where id = v_request.application_id for update;
  if v_app.status <> 'changes_requested' then
    raise exception 'LINK_INVALID';
  end if;

  select array_agg(d.document_type) into v_sent
    from jsonb_to_recordset(p_documents) as d(document_type text);
  if v_sent is null
     or cardinality(v_sent) <> cardinality(v_request.document_types)
     or not (v_sent @> v_request.document_types and v_sent <@ v_request.document_types) then
    raise exception 'DOCUMENTS_MISMATCH';
  end if;

  insert into public.application_documents
    (application_id, user_id, document_type, file_name, storage_path, mime_type, size_bytes)
  select v_app.id, v_app.user_id, d.document_type, d.file_name, d.storage_path, d.mime_type, d.size_bytes
    from jsonb_to_recordset(p_documents)
      as d(document_type text, file_name text, storage_path text, mime_type text, size_bytes bigint)
  on conflict (application_id, document_type) do update
    set file_name = excluded.file_name,
        storage_path = excluded.storage_path,
        mime_type = excluded.mime_type,
        size_bytes = excluded.size_bytes,
        created_at = now();

  update public.application_change_requests set used_at = now() where id = v_request.id;
  update public.account_applications
     set status = 'pending', resubmitted_at = now(), review_notes = null
   where id = v_app.id;

  select business_name into v_business from public.application_businesses where application_id = v_app.id;
  insert into public.admin_activity_log
    (application_id, business_name, actor, actor_id, action, category, before_value, after_value, reason)
  values (
    v_app.id, coalesce(v_business, v_app.full_name), v_app.full_name, null,
    'Documents resubmitted', 'verification', 'Changes requested', 'Pending',
    'The applicant uploaded ' || cardinality(v_sent) || ' requested document(s).'
  );

  return v_app.id;
end;
$$;

-- an application waiting on its applicant can still be rejected (for example when they never answer)
create or replace function public.reject_application(
  p_application_id uuid,
  p_actor_id uuid,
  p_actor_name text,
  p_reason text
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_app public.account_applications%rowtype;
  v_business public.application_businesses%rowtype;
  v_owner text;
begin
  select * into v_app from public.account_applications where id = p_application_id for update;
  if not found then
    raise exception 'APPLICATION_NOT_FOUND';
  end if;
  if v_app.status = 'rejected' then
    return false;
  end if;
  if v_app.status not in ('pending', 'changes_requested') then
    raise exception 'APPLICATION_NOT_PENDING';
  end if;

  select * into v_business from public.application_businesses where application_id = p_application_id;
  select owner_legal_name into v_owner from public.application_identities where application_id = p_application_id;

  insert into public.rejected_accounts (
    application_id, reference_code, email, full_name, owner_legal_name, phone, business_name,
    business_type, location, plan_code, rejection_reason, submitted_at, rejected_at, rejected_by, email_sent
  )
  values (
    v_app.id, v_app.reference_code, v_app.email, v_app.full_name, coalesce(v_owner, v_app.full_name), v_app.phone,
    v_business.business_name, v_business.business_type,
    nullif(concat_ws(', ', v_business.city, v_business.province), ''),
    v_app.plan_code, p_reason, v_app.submitted_at, now(), p_actor_name, false
  )
  on conflict (application_id) do update
    set rejection_reason = excluded.rejection_reason,
        rejected_at = excluded.rejected_at,
        rejected_by = excluded.rejected_by;

  delete from public.application_change_requests where application_id = p_application_id;

  update public.account_applications
     set status = 'rejected',
         decided_at = now(),
         reviewed_at = now(),
         reviewed_by = p_actor_name,
         review_notes = p_reason
   where id = p_application_id;

  insert into public.admin_activity_log
    (application_id, business_name, actor, actor_id, action, category, before_value, after_value, reason)
  values (
    p_application_id, coalesce(v_business.business_name, v_app.full_name), p_actor_name, p_actor_id,
    'Application rejected', 'verification',
    case when v_app.status = 'pending' then 'Pending' else 'Changes requested' end,
    'Rejected', p_reason
  );

  return true;
end;
$$;

revoke all on function public.request_application_changes(uuid, uuid, text, text[], text, text, timestamptz) from public, anon, authenticated;
revoke all on function public.renew_change_link(uuid, text, timestamptz) from public, anon, authenticated;
revoke all on function public.submit_application_changes(text, jsonb) from public, anon, authenticated;
revoke all on function public.reject_application(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.request_application_changes(uuid, uuid, text, text[], text, text, timestamptz) to service_role;
grant execute on function public.renew_change_link(uuid, text, timestamptz) to service_role;
grant execute on function public.submit_application_changes(text, jsonb) to service_role;
grant execute on function public.reject_application(uuid, uuid, text, text) to service_role;

commit;

notify pgrst, 'reload schema';
