-- Keep inactive permissions inert in every role template.
update repo.role_permission_defaults d
set enabled = false
from repo.permission_catalog c
where c.permission_key = d.permission_key
  and c.is_active = false
  and d.enabled = true;

-- A moderator is a reviewer, not a content uploader or metadata administrator.
update repo.role_permission_defaults
set enabled = false
where role_key = 'moderator'
  and permission_key in (
    'analytics.view',
    'items.create',
    'items.update_own',
    'items.update'
  )
  and enabled = true;
