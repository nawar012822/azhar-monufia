DROP FUNCTION repo.user_permission_matrix(uuid,bigint);
CREATE FUNCTION repo.user_permission_matrix(p_user uuid,p_org bigint)
RETURNS TABLE(
 permission_key text,category_key text,category_ar text,label_ar text,description_ar text,
 dangerous boolean,owner_only boolean,role_default boolean,override_enabled boolean,
 effective_enabled boolean,override_source_org bigint,is_active boolean
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog','repo','auth'
AS $function$
DECLARE v_is_privileged boolean;
BEGIN
 IF NOT repo.has_permission('members.manage_permissions',p_org) THEN
  RAISE EXCEPTION 'not allowed to manage permissions in this scope';
 END IF;
 IF EXISTS(SELECT 1 FROM repo.platform_admins WHERE user_id=p_user AND is_owner) THEN
  RAISE EXCEPTION 'owner permissions are immutable';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM repo.orgs WHERE id=p_org) THEN RAISE EXCEPTION 'unknown scope'; END IF;
 SELECT EXISTS(SELECT 1 FROM repo.platform_admins WHERE user_id=p_user) INTO v_is_privileged;
 RETURN QUERY
 SELECT c.permission_key,c.category_key,c.category_ar,c.label_ar,c.description_ar,
   c.dangerous,c.owner_only,
   (c.is_active AND (v_is_privileged OR repo.permission_default_for_user(p_user,p_org,c.permission_key))),
   ov.enabled,
   (c.is_active AND COALESCE(ov.enabled,(v_is_privileged OR repo.permission_default_for_user(p_user,p_org,c.permission_key)))),
   ov.org_id,c.is_active
 FROM repo.permission_catalog c
 LEFT JOIN LATERAL(
   SELECT uo.enabled,uo.org_id FROM repo.user_permission_overrides uo
   LEFT JOIN repo.orgs assigned ON assigned.id=uo.org_id
   JOIN repo.orgs target ON target.id=p_org
   WHERE uo.user_id=p_user AND uo.permission_key=c.permission_key
     AND (uo.org_id IS NULL OR target.path=assigned.path OR target.path LIKE assigned.path||'/%')
   ORDER BY COALESCE(length(assigned.path),0) DESC,uo.updated_at DESC
   LIMIT 1
 ) ov ON true
 ORDER BY c.sort,c.permission_key;
END
$function$;

DROP FUNCTION repo.role_permission_matrix(text);
CREATE FUNCTION repo.role_permission_matrix(p_role text)
RETURNS TABLE(
 permission_key text,category_key text,category_ar text,label_ar text,description_ar text,
 dangerous boolean,owner_only boolean,enabled boolean,is_active boolean
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog','repo','auth'
AS $function$
BEGIN
 IF NOT repo.is_owner() THEN RAISE EXCEPTION 'owner only'; END IF;
 IF p_role NOT IN ('uploader','moderator','supervisor','admin','content_editor','content_publisher','content_manager') THEN
  RAISE EXCEPTION 'invalid role template';
 END IF;
 RETURN QUERY
 SELECT c.permission_key,c.category_key,c.category_ar,c.label_ar,c.description_ar,
   c.dangerous,c.owner_only,COALESCE(d.enabled,false),c.is_active
 FROM repo.permission_catalog c
 LEFT JOIN repo.role_permission_defaults d ON d.permission_key=c.permission_key AND d.role_key=p_role
 ORDER BY c.sort,c.permission_key;
END
$function$;

REVOKE ALL ON FUNCTION repo.user_permission_matrix(uuid,bigint) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION repo.user_permission_matrix(uuid,bigint) TO authenticated;
REVOKE ALL ON FUNCTION repo.role_permission_matrix(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION repo.role_permission_matrix(text) TO authenticated;
