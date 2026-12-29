drop policy if exists files_write on repo.item_files;
create policy files_write on repo.item_files for all to authenticated
using (not repo.blocked('upload') and exists(
  select 1 from repo.items i where i.id=item_files.item_id and (
    (i.submitted_by=(select auth.uid()) and i.status<>'approved'::repo.item_status and repo.has_permission('items.create',i.org_id))
    or repo.has_permission('items.update',i.org_id))
))
with check (not repo.blocked('upload') and exists(
  select 1 from repo.items i where i.id=item_files.item_id and (
    (i.submitted_by=(select auth.uid()) and i.status<>'approved'::repo.item_status and repo.has_permission('items.create',i.org_id))
    or repo.has_permission('items.update',i.org_id))
  and split_part(item_files.file_key,'/',1)=i.org_id::text
));

drop policy if exists files_delete on storage.objects;
create policy files_delete on storage.objects for delete to authenticated
using (
  bucket_id='files' and not repo.blocked('all') and (
    (owner=(select auth.uid()) and not repo.file_is_published(name)
      and (repo.has_permission('items.update_own',(storage.foldername(name))[1]::bigint)
        or repo.has_permission('items.create',(storage.foldername(name))[1]::bigint)))
    or repo.has_permission('items.delete',(storage.foldername(name))[1]::bigint))
);
