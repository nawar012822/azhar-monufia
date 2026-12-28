-- Keep section-role choices aligned with implemented editorial content managers.
-- Research Tools is an interactive utility, not an editorial content collection.
alter table repo.section_memberships
  drop constraint if exists section_memberships_section_key_check;
alter table repo.section_memberships
  add constraint section_memberships_section_key_check
  check (section_key in ('news','resources','dictionary'));

create or replace function repo.can_manage_section(
  p_section text,
  p_org bigint,
  p_min_role text default 'editor'
) returns boolean
language sql stable security definer
set search_path = repo, public
as $$
  select
    p_section in ('news','resources','dictionary')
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
          and (target_org.path = assigned_org.path or target_org.path like assigned_org.path || '/%')
      )
    )
$$;

create or replace function repo.set_section_role(
  p_user uuid,p_org bigint,p_section text,p_role text
) returns void
language plpgsql security definer
set search_path = repo, public
as $$
begin
  if repo.blocked('all') then raise exception 'not allowed'; end if;
  if p_section not in ('news','resources','dictionary') then raise exception 'invalid content section'; end if;
  if p_role not in ('editor','publisher','manager') then raise exception 'invalid section role'; end if;
  if not exists (select 1 from repo.orgs where id = p_org) then raise exception 'invalid organization scope'; end if;

  if p_role = 'manager' then
    if not repo.is_platform_admin() then raise exception 'only platform admin can appoint section managers'; end if;
  elsif not repo.is_platform_admin() and not repo.has_role(p_org, 'admin'::repo.role_level) then
    raise exception 'you are not an admin of this scope';
  end if;

  perform repo.assert_can_manage(p_user, p_role = 'manager');

  insert into repo.section_memberships (user_id,org_id,section_key,role,created_by,updated_at)
  values (p_user,p_org,p_section,p_role,auth.uid(),now())
  on conflict (user_id,org_id,section_key)
  do update set role=excluded.role,updated_at=now(),created_by=auth.uid();
end
$$;

revoke all on function repo.can_manage_section(text,bigint,text) from public;
revoke all on function repo.set_section_role(uuid,bigint,text,text) from public;
grant execute on function repo.can_manage_section(text,bigint,text) to anon,authenticated;
grant execute on function repo.set_section_role(uuid,bigint,text,text) to authenticated;
