create or replace function repo.has_permission(p_permission text, p_org bigint default null)
returns boolean language plpgsql stable security definer
set search_path to 'pg_catalog','repo','auth'
as $function$
declare v_target_path text; v_override boolean; v_active boolean; v_owner_only boolean;
begin
  if (select auth.uid()) is null then return false; end if;
  if repo.is_owner() then return true; end if;
  if repo.blocked('all') then return false; end if;
  select is_active,owner_only into v_active,v_owner_only
  from repo.permission_catalog where permission_key=p_permission;
  if not found or not coalesce(v_active,false) or coalesce(v_owner_only,false) then return false; end if;
  if p_org is null then
    select enabled into v_override from repo.user_permission_overrides
    where user_id=(select auth.uid()) and org_id is null and permission_key=p_permission
    order by updated_at desc limit 1;
    if found then return v_override; end if;
    return repo.is_platform_admin();
  end if;
  select path into v_target_path from repo.orgs where id=p_org;
  if v_target_path is null then return false; end if;
  select up.enabled into v_override
  from repo.user_permission_overrides up
  left join repo.orgs assigned on assigned.id=up.org_id
  where up.user_id=(select auth.uid()) and up.permission_key=p_permission
    and (up.org_id is null or v_target_path=assigned.path or v_target_path like assigned.path||'/%')
  order by coalesce(length(assigned.path),0) desc,up.updated_at desc limit 1;
  if found then return v_override; end if;
  if repo.is_platform_admin() then return true; end if;
  return repo.permission_default_for_user((select auth.uid()),p_org,p_permission);
end
$function$;

create or replace function repo.set_item_status(p_item bigint,p_status repo.item_status)
returns void language plpgsql security definer
set search_path to 'pg_catalog','repo','auth'
as $function$
declare v_org bigint; v_current repo.item_status;
begin
  if (select auth.uid()) is null then raise exception 'authentication required'; end if;
  select org_id,status into v_org,v_current from repo.items where id=p_item for update;
  if not found then raise exception 'item not found'; end if;
  if p_status=v_current then return; end if;
  if p_status='approved' then
    if not repo.has_permission('items.approve',v_org) then raise exception 'permission denied: items.approve'; end if;
  elsif p_status='rejected' then
    if not repo.has_permission('items.reject',v_org) then raise exception 'permission denied: items.reject'; end if;
  else
    if not repo.has_permission('items.update',v_org) then raise exception 'permission denied: items.update'; end if;
  end if;
  update repo.items set status=p_status where id=p_item;
end
$function$;
revoke all on function repo.set_item_status(bigint,repo.item_status) from public,anon;
grant execute on function repo.set_item_status(bigint,repo.item_status) to authenticated;

drop policy if exists items_deposit on repo.items;
create policy items_deposit on repo.items for insert to authenticated with check (
  not repo.blocked('upload') and submitted_by=(select auth.uid()) and (
    (status=any(array['draft'::repo.item_status,'pending'::repo.item_status]) and repo.has_permission('items.create',org_id))
    or (status='approved'::repo.item_status and repo.has_permission('items.create',org_id)
      and repo.has_permission('items.approve',org_id) and repo.can_publish(org_id))
  )
);
drop policy if exists items_owner_discard on repo.items;
create policy items_owner_discard on repo.items for delete to authenticated using (
  not repo.blocked('all') and submitted_by=(select auth.uid())
  and status=any(array['draft'::repo.item_status,'pending'::repo.item_status])
  and not exists(select 1 from repo.item_files f where f.item_id=items.id)
);
drop policy if exists items_read on repo.items;
create policy items_read on repo.items for select to anon,authenticated using (
  not repo.blocked('all')
  and exists(select 1 from repo.orgs o where o.id=items.org_id and o.archived_at is null)
  and (status='approved'::repo.item_status or submitted_by=(select auth.uid())
    or repo.has_permission('items.view_all',org_id) or repo.has_permission('items.review',org_id))
);
drop policy if exists files_read on repo.item_files;
create policy files_read on repo.item_files for select to anon,authenticated using (
  not repo.blocked('download') and exists(
    select 1 from repo.items i join repo.orgs o on o.id=i.org_id
    where i.id=item_files.item_id and o.archived_at is null
      and ((i.status='approved'::repo.item_status and
        (i.access='open'::repo.access_level or (i.access='restricted'::repo.access_level and (select auth.uid()) is not null)))
        or i.submitted_by=(select auth.uid()) or repo.has_permission('items.view_all',i.org_id)
        or repo.has_permission('items.review',i.org_id))
  )
);
drop policy if exists files_write on repo.item_files;
create policy files_write on repo.item_files for all to authenticated
using (not repo.blocked('upload') and exists(
  select 1 from repo.items i where i.id=item_files.item_id and (
    (i.submitted_by=(select auth.uid()) and i.status<>'approved'::repo.item_status and repo.has_permission('items.update_own',i.org_id))
    or repo.has_permission('items.update',i.org_id))
))
with check (not repo.blocked('upload') and exists(
  select 1 from repo.items i where i.id=item_files.item_id and (
    (i.submitted_by=(select auth.uid()) and i.status<>'approved'::repo.item_status and repo.has_permission('items.update_own',i.org_id))
    or repo.has_permission('items.update',i.org_id))
  and split_part(item_files.file_key,'/',1)=i.org_id::text
));

drop policy if exists files_owner_read on storage.objects;
create policy files_owner_read on storage.objects for select to authenticated
using (bucket_id='files' and owner=(select auth.uid()) and not repo.blocked('download'));
drop policy if exists files_read on storage.objects;
create policy files_read on storage.objects for select to authenticated using (
  bucket_id='files' and not repo.blocked('download') and exists(
    select 1 from repo.item_files f join repo.items i on i.id=f.item_id
    where f.bucket='files' and f.file_key=storage.objects.name and (
      (i.status='approved'::repo.item_status and
        (i.access='open'::repo.access_level or (i.access='restricted'::repo.access_level and (select auth.uid()) is not null)))
      or i.submitted_by=(select auth.uid()) or repo.has_permission('items.view_all',i.org_id)
      or repo.has_permission('items.review',i.org_id))
  )
);
drop policy if exists files_upload on storage.objects;
create policy files_upload on storage.objects for insert to authenticated with check (
  bucket_id='files' and not repo.blocked('upload')
  and repo.has_permission('items.create',(storage.foldername(name))[1]::bigint)
);
drop policy if exists files_delete on storage.objects;
create policy files_delete on storage.objects for delete to authenticated using (
  bucket_id='files' and not repo.blocked('all') and (
    (owner=(select auth.uid()) and not repo.file_is_published(name)
      and repo.has_permission('items.update_own',(storage.foldername(name))[1]::bigint))
    or repo.has_permission('items.delete',(storage.foldername(name))[1]::bigint))
);
drop policy if exists files_update_own on storage.objects;
create policy files_update_own on storage.objects for update to authenticated
using (bucket_id='files' and owner=(select auth.uid()) and not repo.file_is_published(name)
  and repo.has_permission('items.update_own',(storage.foldername(name))[1]::bigint))
with check (bucket_id='files' and owner=(select auth.uid()) and not repo.file_is_published(name)
  and repo.has_permission('items.update_own',(storage.foldername(name))[1]::bigint));

update repo.permission_catalog set is_active=true where permission_key='analytics.view';
update repo.permission_catalog set is_active=false where permission_key='collections.view';
