-- lets a signed-in person see and end their own sessions (auth.sessions is not exposed to the api)
create or replace function public.list_own_sessions()
returns table (id uuid, created_at timestamptz, updated_at timestamptz, user_agent text, is_current boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.created_at, coalesce(s.refreshed_at at time zone 'utc', s.updated_at, s.created_at) as updated_at,
         s.user_agent, s.id = nullif(auth.jwt() ->> 'session_id', '')::uuid as is_current
  from auth.sessions s
  where s.user_id = auth.uid()
    and (s.not_after is null or s.not_after > now())
  order by is_current desc, 3 desc
$$;

-- ends one other session; the current one is signed out with the normal sign-out
create or replace function public.revoke_own_session(p_session_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  removed integer;
begin
  if auth.uid() is null then
    raise exception 'UNAUTHORIZED' using errcode = '42501';
  end if;
  delete from auth.sessions
  where id = p_session_id
    and user_id = auth.uid()
    and id is distinct from nullif(auth.jwt() ->> 'session_id', '')::uuid;
  get diagnostics removed = row_count;
  return removed = 1;
end
$$;

revoke all on function public.list_own_sessions() from public, anon;
revoke all on function public.revoke_own_session(uuid) from public, anon;
grant execute on function public.list_own_sessions() to authenticated;
grant execute on function public.revoke_own_session(uuid) to authenticated;
