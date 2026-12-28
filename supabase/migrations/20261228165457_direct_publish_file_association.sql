-- Allow an uploader with explicit direct-publish permission to attach the uploaded
-- file row to the approved item they just created. Do not grant UPDATE or DELETE.
-- This mirrors repo.items' items_deposit policy, which already permits approved inserts
-- when repo.can_publish(org_id) is true.
drop policy if exists files_direct_publish_insert on repo.item_files;

create policy files_direct_publish_insert
on repo.item_files
for insert
to authenticated
with check (
  not repo.blocked('upload')
  and exists (
    select 1
    from repo.items i
    where i.id = item_files.item_id
      and i.status = 'approved'
      and i.submitted_by = auth.uid()
      and repo.can_publish(i.org_id)
      and split_part(item_files.file_key, '/', 1) = i.org_id::text
  )
);
