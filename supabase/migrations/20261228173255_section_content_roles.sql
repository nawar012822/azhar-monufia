-- Section-level editorial permissions are separate from repository item memberships.
-- Existing uploader/moderator/admin semantics and can_publish are intentionally unchanged.

create table if not exists repo.section_memberships (
  user_id uuid not null references auth.users(id) on delete cascade,
  org_id bigint not null references repo.orgs(id) on delete cascade,
  section_key text not null check (section_key in ('news','resources','dictionary','research_tools')),
  role text not null check (role in ('editor','publisher','manager')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, org_id, section_key)
);

create index if not exists section_memberships_scope
  on repo.section_memberships (org_id, section_key, role);
create index if not exists section_memberships_user
  on repo.section_memberships (user_id, section_key);

alter table repo.section_memberships enable row level security;

drop policy if exists section_memberships_read on repo.section_memberships;
create policy section_memberships_read
on repo.section_memberships
for select
to authenticated
using (
  user_id = auth.uid()
  or repo.has_role(org_id, 'admin'::repo.role_level)
);

grant select on repo.section_memberships to authenticated;
revoke insert, update, delete on repo.section_memberships from anon, authenticated;

create or replace function repo.can_manage_section(
  p_section text,
  p_org bigint,
  p_min_role text default 'editor'
) returns boolean
language sql
stable
security definer
set search_path = repo, public
as $$
  select
    p_section in ('news','resources','dictionary','research_tools')
    and p_min_role in ('editor','publisher','manager')
    and not repo.blocked('all')
    and (
      repo.is_platform_admin()
      or exists (
        select 1
        from repo.section_memberships sm
        join repo.orgs assigned_org on assigned_org.id = sm.org_id
        join repo.orgs target_org on target_org.id = p_org
        where sm.user_id = auth.uid()
          and sm.section_key = p_section
          and case sm.role when 'editor' then 1 when 'publisher' then 2 when 'manager' then 3 else 0 end
              >= case p_min_role when 'editor' then 1 when 'publisher' then 2 when 'manager' then 3 else 99 end
          and (
            target_org.path = assigned_org.path
            or target_org.path like assigned_org.path || '/%'
          )
      )
    )
$$;

create or replace function repo.set_section_role(
  p_user uuid,
  p_org bigint,
  p_section text,
  p_role text
) returns void
language plpgsql
security definer
set search_path = repo, public
as $$
begin
  if repo.blocked('all') then raise exception 'not allowed'; end if;
  if p_section not in ('news','resources','dictionary','research_tools') then
    raise exception 'invalid content section';
  end if;
  if p_role not in ('editor','publisher','manager') then
    raise exception 'invalid section role';
  end if;
  if not exists (select 1 from repo.orgs where id = p_org) then
    raise exception 'invalid organization scope';
  end if;

  -- Only the platform admin may appoint a section manager.
  -- Scoped organization admins may appoint editors and publishers within their own subtree.
  if p_role = 'manager' then
    if not repo.is_platform_admin() then raise exception 'only platform admin can appoint section managers'; end if;
  elsif not repo.is_platform_admin() and not repo.has_role(p_org, 'admin'::repo.role_level) then
    raise exception 'you are not an admin of this scope';
  end if;

  perform repo.assert_can_manage(p_user, p_role = 'manager');

  insert into repo.section_memberships (user_id, org_id, section_key, role, created_by, updated_at)
  values (p_user, p_org, p_section, p_role, auth.uid(), now())
  on conflict (user_id, org_id, section_key)
  do update set role = excluded.role, updated_at = now(), created_by = auth.uid();
end
$$;

create or replace function repo.remove_section_role(
  p_user uuid,
  p_org bigint,
  p_section text
) returns void
language plpgsql
security definer
set search_path = repo, public
as $$
declare existing_role text;
begin
  if repo.blocked('all') then raise exception 'not allowed'; end if;
  select role into existing_role
  from repo.section_memberships
  where user_id = p_user and org_id = p_org and section_key = p_section;
  if existing_role is null then return; end if;

  if existing_role = 'manager' then
    if not repo.is_platform_admin() then raise exception 'only platform admin can remove section managers'; end if;
  elsif not repo.is_platform_admin() and not repo.has_role(p_org, 'admin'::repo.role_level) then
    raise exception 'you are not an admin of this scope';
  end if;

  perform repo.assert_can_manage(p_user, existing_role = 'manager');
  delete from repo.section_memberships
  where user_id = p_user and org_id = p_org and section_key = p_section;
end
$$;

revoke all on function repo.can_manage_section(text,bigint,text) from public;
revoke all on function repo.set_section_role(uuid,bigint,text,text) from public;
revoke all on function repo.remove_section_role(uuid,bigint,text) from public;
grant execute on function repo.can_manage_section(text,bigint,text) to anon, authenticated;
grant execute on function repo.set_section_role(uuid,bigint,text,text) to authenticated;
grant execute on function repo.remove_section_role(uuid,bigint,text) to authenticated;
