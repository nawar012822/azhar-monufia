
CREATE OR REPLACE FUNCTION repo.has_role(p_org bigint,p_min repo.role_level)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'repo','public','auth'
AS $function$
 SELECT NOT repo.blocked('all') AND (
  repo.is_platform_admin()
  OR EXISTS(
   SELECT 1 FROM repo.memberships m
   JOIN repo.orgs a ON a.id=m.org_id JOIN repo.orgs t ON t.id=p_org
   WHERE m.user_id=(SELECT auth.uid()) AND m.role>=p_min
     AND (t.path=a.path OR t.path LIKE a.path||'/%')
  )
 )
$function$;

CREATE OR REPLACE FUNCTION repo.permission_default_for_user(p_user uuid,p_org bigint,p_permission text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog','repo','auth'
AS $function$
 SELECT EXISTS(
  SELECT 1 FROM repo.memberships m
  JOIN repo.orgs a ON a.id=m.org_id JOIN repo.orgs t ON t.id=p_org
  JOIN repo.role_permission_defaults d ON d.role_key=m.role::text AND d.permission_key=p_permission AND d.enabled
  JOIN repo.permission_catalog c ON c.permission_key=d.permission_key AND c.is_active
  WHERE m.user_id=p_user AND (t.path=a.path OR t.path LIKE a.path||'/%')
 )
 OR EXISTS(
  SELECT 1 FROM repo.supervisor_memberships sm
  JOIN repo.role_permission_defaults d ON d.role_key='supervisor' AND d.permission_key=p_permission AND d.enabled
  JOIN repo.permission_catalog c ON c.permission_key=d.permission_key AND c.is_active
  WHERE sm.user_id=p_user AND sm.org_id=p_org
 )
 OR EXISTS(
  SELECT 1 FROM repo.section_memberships sm
  JOIN repo.orgs a ON a.id=sm.org_id JOIN repo.orgs t ON t.id=p_org
  JOIN repo.role_permission_defaults d ON d.role_key=CASE sm.role WHEN 'editor' THEN 'content_editor' WHEN 'publisher' THEN 'content_publisher' WHEN 'manager' THEN 'content_manager' END
    AND d.permission_key=p_permission AND d.enabled
  JOIN repo.permission_catalog c ON c.permission_key=d.permission_key AND c.is_active
  WHERE sm.user_id=p_user AND (t.path=a.path OR t.path LIKE a.path||'/%')
    AND p_permission LIKE 'content.'||sm.section_key||'.%'
 )
$function$;

-- Supervisors manage the team; they do not automatically exercise reviewer approval.
UPDATE repo.role_permission_defaults
SET enabled = permission_key IN (
  'orgs.view','items.view_all','analytics.view',
  'members.view','members.assign_role','members.revoke_role'
)
WHERE role_key='supervisor';
