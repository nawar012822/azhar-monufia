create or replace function repo.find_user_by_email(p_email text)
returns table(id uuid, email text, full_name text)
language sql
stable
security definer
set search_path to 'pg_catalog', 'repo', 'public', 'auth'
as $function$
  select p.id, p.email, p.full_name
  from repo.profiles p
  where lower(p.email) = lower(trim(p_email))
    and exists (
      select 1
      from repo.my_permission_scopes() s
      where 'members.assign_role' = any(s.permissions)
         or 'members.manage_permissions' = any(s.permissions)
    )
$function$;

create or replace function repo.admin_users(
  p_q text default '',
  p_limit integer default 50,
  p_offset integer default 0
)
returns table(
  id uuid,
  email text,
  full_name text,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  is_owner boolean,
  is_super boolean,
  banned boolean,
  suspended_until timestamptz,
  no_download boolean,
  no_upload boolean,
  roles jsonb,
  total bigint
)
language sql
stable
security definer
set search_path to 'pg_catalog', 'repo', 'public', 'auth'
as $function$
  with me as (select repo.is_owner() as owner),
  scopes as (select * from repo.my_permission_scopes()),
  base as (
    select
      u.id, u.email::text as email, u.created_at, u.last_sign_in_at,
      (
        exists (
          select 1
          from scopes s
          join repo.memberships m on m.user_id = u.id
          join repo.orgs assigned on assigned.id = m.org_id
          where 'members.view' = any(s.permissions)
            and (assigned.path = s.path or assigned.path like s.path || '/%')
        )
        or exists (
          select 1
          from scopes s
          join repo.section_memberships sm on sm.user_id = u.id
          join repo.orgs assigned on assigned.id = sm.org_id
          where 'members.view' = any(s.permissions)
            and (assigned.path = s.path or assigned.path like s.path || '/%')
        )
      ) as in_scope
    from auth.users u
    cross join me
    where (
      me.owner
      or exists (
        select 1 from scopes s
        join repo.memberships m on m.user_id = u.id
        join repo.orgs assigned on assigned.id = m.org_id
        where 'members.view' = any(s.permissions)
          and (assigned.path = s.path or assigned.path like s.path || '/%')
      )
      or exists (
        select 1 from scopes s
        join repo.section_memberships sm on sm.user_id = u.id
        join repo.orgs assigned on assigned.id = sm.org_id
        where 'members.view' = any(s.permissions)
          and (assigned.path = s.path or assigned.path like s.path || '/%')
      )
      or (
        coalesce(trim(p_q), '') <> ''
        and lower(u.email) = lower(trim(p_q))
        and exists (
          select 1 from scopes s
          where 'members.assign_role' = any(s.permissions)
             or 'members.manage_permissions' = any(s.permissions)
        )
      )
    )
    and (
      coalesce(trim(p_q), '') = ''
      or u.email ilike '%' || trim(p_q) || '%'
      or exists (
        select 1 from repo.profiles p
        where p.id = u.id and p.full_name ilike '%' || trim(p_q) || '%'
      )
    )
  )
  select
    b.id, b.email, p.full_name, b.created_at,
    case when me.owner or b.in_scope then b.last_sign_in_at end,
    coalesce(a.is_owner, false), a.user_id is not null,
    (coalesce(s.banned, false) and (me.owner or b.in_scope)),
    case when me.owner or b.in_scope then s.suspended_until end,
    (coalesce(s.no_download, false) and (me.owner or b.in_scope)),
    (coalesce(s.no_upload, false) and (me.owner or b.in_scope)),
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'org_id', m.org_id, 'org', o.name_ar, 'path', o.path,
        'role', m.role, 'can_publish', m.can_publish
      ))
      from repo.memberships m
      join repo.orgs o on o.id = m.org_id
      where m.user_id = b.id
        and (me.owner or repo.has_permission('members.view', m.org_id))
    ), '[]'::jsonb),
    count(*) over ()
  from base b
  cross join me
  left join repo.profiles p on p.id = b.id
  left join repo.platform_admins a on a.user_id = b.id
  left join repo.user_status s on s.user_id = b.id
  order by (a.user_id is not null) desc, b.created_at desc
  limit least(greatest(p_limit, 1), 100)
  offset greatest(p_offset, 0)
$function$;
