drop policy if exists orgs_read on repo.orgs;
create policy orgs_read on repo.orgs
for select to anon, authenticated
using (
  archived_at is null
  or repo.is_platform_admin()
  or repo.has_permission('orgs.restore', id)
);
