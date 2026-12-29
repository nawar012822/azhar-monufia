-- Allow scoped reviewers to read items and their PDFs in the review workspace.
drop policy if exists items_read on repo.items;
create policy items_read on repo.items
for select to anon, authenticated
using (
  exists (
    select 1 from repo.orgs o
    where o.id = items.org_id and o.archived_at is null
  )
  and (
    status = 'approved'
    or submitted_by = (select auth.uid())
    or repo.has_permission('items.view_all', org_id)
    or repo.has_permission('items.review', org_id)
  )
);

drop policy if exists files_read on repo.item_files;
create policy files_read on repo.item_files
for select to anon, authenticated
using (
  exists (
    select 1
    from repo.items i
    join repo.orgs o on o.id = i.org_id
    where i.id = item_files.item_id
      and o.archived_at is null
      and (
        (i.status = 'approved' and (
          i.access = 'open'
          or (i.access = 'restricted' and (select auth.uid()) is not null)
        ))
        or i.submitted_by = (select auth.uid())
        or repo.has_permission('items.view_all', i.org_id)
        or repo.has_permission('items.review', i.org_id)
      )
  )
);

-- Scoped member managers can read memberships and content responsibilities only
-- for people and organizations within the exact scope delegated to them.
drop policy if exists mem_admin_read on repo.memberships;
create policy mem_admin_read on repo.memberships
for select to authenticated
using (
  repo.has_role(org_id, 'admin'::repo.role_level)
  or repo.has_permission('members.view', org_id)
);

drop policy if exists section_memberships_read on repo.section_memberships;
create policy section_memberships_read on repo.section_memberships
for select to authenticated
using (
  user_id = (select auth.uid())
  or repo.has_role(org_id, 'admin'::repo.role_level)
  or repo.has_permission('members.view', org_id)
);

-- Do not expose the entire account directory to a scoped manager merely because
-- they have members.view in one organization.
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
  with me as (
    select repo.is_owner() as owner
  ),
  scopes as (
    select * from repo.my_permission_scopes()
  ),
  base as (
    select
      u.id,
      u.email::text as email,
      u.created_at,
      u.last_sign_in_at,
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
      or (
        coalesce(trim(p_q), '') <> ''
        and lower(u.email) = lower(trim(p_q))
        and exists (
          select 1 from scopes s
          where 'members.assign_role' = any(s.permissions)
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
    b.id,
    b.email,
    p.full_name,
    b.created_at,
    case when me.owner or b.in_scope then b.last_sign_in_at end,
    coalesce(a.is_owner, false),
    a.user_id is not null,
    (coalesce(s.banned, false) and (me.owner or b.in_scope)),
    case when me.owner or b.in_scope then s.suspended_until end,
    (coalesce(s.no_download, false) and (me.owner or b.in_scope)),
    (coalesce(s.no_upload, false) and (me.owner or b.in_scope)),
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'org_id', m.org_id,
        'org', o.name_ar,
        'path', o.path,
        'role', m.role,
        'can_publish', m.can_publish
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
