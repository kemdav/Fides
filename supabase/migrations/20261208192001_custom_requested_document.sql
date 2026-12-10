-- ============================================================
-- Fides: an administrator can name a document that is not in the catalog
--
-- It travels in the other_permit slot. The typed name is kept on the request
-- and then on the uploaded file, so every screen can call it by that name.
-- One per request: an application holds one file per document type.
-- ============================================================

begin;

alter table public.application_change_requests add column if not exists other_label text;
alter table public.application_change_requests
  add constraint application_change_requests_other_label_check
  check (other_label is null or (char_length(other_label) between 3 and 80 and 'other_permit' = any (document_types)));

alter table public.application_documents add column if not exists label text;
alter table public.application_documents
  add constraint application_documents_label_check check (label is null or char_length(label) between 3 and 80);

drop function if exists public.request_application_changes(uuid, uuid, text, text[], text[], text, text, timestamptz);

create function public.request_application_changes(
  p_application_id uuid,
  p_actor_id uuid,
  p_actor_name text,
  p_document_types text[],
  p_business_fields text[],
  p_note text,
  p_token_hash text,
  p_expires_at timestamptz,
  p_other_label text default null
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
  v_fields text;
begin
  select * into v_app from public.account_applications where id = p_application_id for update;
  if not found then
    raise exception 'APPLICATION_NOT_FOUND';
  end if;
  if v_app.status <> 'pending' then
    raise exception 'APPLICATION_NOT_PENDING';
  end if;
  if cardinality(p_document_types) + cardinality(p_business_fields) = 0 then
    raise exception 'NOTHING_REQUESTED';
  end if;
  if exists (
    select 1 from unnest(p_document_types) as wanted
    where not exists (select 1 from public.document_types t where t.code = wanted)
  ) then
    raise exception 'DOCUMENT_UNKNOWN';
  end if;
  if not (p_business_fields <@ array['business_name', 'business_type', 'established_year', 'street_address', 'city', 'province', 'zip_code']) then
    raise exception 'FIELD_UNKNOWN';
  end if;

  delete from public.application_change_requests where application_id = p_application_id and used_at is null;
  insert into public.application_change_requests
    (application_id, document_types, business_fields, note, token_hash, expires_at, requested_by, other_label)
  values (p_application_id, p_document_types, p_business_fields, p_note, p_token_hash, p_expires_at, p_actor_name, p_other_label);

  update public.account_applications
     set status = 'changes_requested', reviewed_at = now(), reviewed_by = p_actor_name, review_notes = p_note
   where id = p_application_id;

  select business_name into v_business from public.application_businesses where application_id = p_application_id;
  select string_agg(case when code = 'other_permit' then coalesce(p_other_label, label) else label end, ', ' order by sort_order) into v_labels
    from public.document_types where code = any (p_document_types);
  v_fields := array_to_string(array(select replace(f, '_', ' ') from unnest(p_business_fields) as f), ', ');

  insert into public.admin_activity_log
    (application_id, business_name, actor, actor_id, action, category, before_value, after_value, reason)
  values (
    p_application_id, coalesce(v_business, v_app.full_name), p_actor_name, p_actor_id,
    'Changes requested', 'verification', 'Pending', 'Changes requested',
    concat_ws('. ', 'Upload: ' || v_labels, 'Correct: ' || nullif(v_fields, ''), p_note)
  );
end;
$$;

revoke all on function public.request_application_changes(uuid, uuid, text, text[], text[], text, text, timestamptz, text) from public, anon, authenticated;
grant execute on function public.request_application_changes(uuid, uuid, text, text[], text[], text, text, timestamptz, text) to service_role;

-- the file takes the name that was asked for. a trigger keeps submit_application_changes as it is
create or replace function public.name_requested_document()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.application_documents
     set label = new.other_label
   where application_id = new.application_id
     and document_type = 'other_permit'
     and 'other_permit' = any (new.document_types);
  return null;
end;
$$;

revoke all on function public.name_requested_document() from public, anon, authenticated;
grant execute on function public.name_requested_document() to service_role;

-- runs when a request is used, which happens in the same transaction as the upload
create trigger application_change_requests_name_document
  after update of used_at on public.application_change_requests
  for each row
  when (old.used_at is null and new.used_at is not null)
  execute function public.name_requested_document();

commit;

notify pgrst, 'reload schema';
