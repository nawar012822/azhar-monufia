
CREATE OR REPLACE FUNCTION repo.set_section_role(p_user uuid,p_org bigint,p_section text,p_role text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','repo','public','auth'
AS $function$
BEGIN
 IF repo.blocked('all') THEN RAISE EXCEPTION 'not allowed'; END IF;
 IF p_section NOT IN ('news','resources','dictionary') THEN RAISE EXCEPTION 'invalid content section'; END IF;
 IF p_role NOT IN ('editor','publisher','manager') THEN RAISE EXCEPTION 'invalid section role'; END IF;
 IF NOT EXISTS(SELECT 1 FROM repo.orgs WHERE id=p_org AND archived_at IS NULL) THEN RAISE EXCEPTION 'invalid organization scope'; END IF;
 IF p_role='manager' THEN
  IF NOT repo.is_platform_admin() THEN RAISE EXCEPTION 'only platform admin can appoint section managers'; END IF;
 ELSIF NOT repo.is_platform_admin() AND NOT EXISTS(
  SELECT 1 FROM repo.memberships m
  JOIN repo.orgs assigned ON assigned.id=m.org_id
  JOIN repo.orgs target ON target.id=p_org
  WHERE m.user_id=auth.uid() AND m.role='admin'
    AND (target.path=assigned.path OR target.path LIKE assigned.path||'/%')
    AND repo.has_permission('members.assign_role',p_org)
 ) THEN
  RAISE EXCEPTION 'only a manager in this organisation tree can assign editorial roles';
 END IF;
 PERFORM repo.assert_can_manage(p_user,p_role='manager');
 INSERT INTO repo.section_memberships(user_id,org_id,section_key,role,created_by,updated_at)
 VALUES(p_user,p_org,p_section,p_role,auth.uid(),now())
 ON CONFLICT(user_id,org_id,section_key)
 DO UPDATE SET role=excluded.role,updated_at=now(),created_by=auth.uid();
END
$function$;

CREATE OR REPLACE FUNCTION repo.remove_section_role(p_user uuid,p_org bigint,p_section text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','repo','public','auth'
AS $function$
DECLARE existing_role text;
BEGIN
 IF repo.blocked('all') THEN RAISE EXCEPTION 'not allowed'; END IF;
 SELECT role INTO existing_role FROM repo.section_memberships
 WHERE user_id=p_user AND org_id=p_org AND section_key=p_section;
 IF existing_role IS NULL THEN RETURN; END IF;
 IF existing_role='manager' THEN
  IF NOT repo.is_platform_admin() THEN RAISE EXCEPTION 'only platform admin can remove section managers'; END IF;
 ELSIF NOT repo.is_platform_admin() AND NOT EXISTS(
  SELECT 1 FROM repo.memberships m
  JOIN repo.orgs assigned ON assigned.id=m.org_id
  JOIN repo.orgs target ON target.id=p_org
  WHERE m.user_id=auth.uid() AND m.role='admin'
    AND (target.path=assigned.path OR target.path LIKE assigned.path||'/%')
    AND repo.has_permission('members.revoke_role',p_org)
 ) THEN
  RAISE EXCEPTION 'only a manager in this organisation tree can remove editorial roles';
 END IF;
 PERFORM repo.assert_can_manage(p_user,existing_role='manager');
 DELETE FROM repo.section_memberships WHERE user_id=p_user AND org_id=p_org AND section_key=p_section;
END
$function$;
