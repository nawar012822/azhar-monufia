
-- Hierarchical academic role delegation and shared platform ownership.
-- Legacy uploader, moderator, admin, editorial roles and all permission keys are retained.

CREATE TABLE IF NOT EXISTS repo.supervisor_memberships (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  org_id bigint NOT NULL REFERENCES repo.orgs(id) ON DELETE CASCADE,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id,org_id)
);
CREATE INDEX IF NOT EXISTS supervisor_memberships_org_id_idx ON repo.supervisor_memberships(org_id);
ALTER TABLE repo.supervisor_memberships ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE repo.supervisor_memberships FROM anon,authenticated;
GRANT SELECT ON TABLE repo.supervisor_memberships TO authenticated;
DROP POLICY IF EXISTS supervisor_memberships_read ON repo.supervisor_memberships;
CREATE POLICY supervisor_memberships_read ON repo.supervisor_memberships FOR SELECT TO authenticated
USING(user_id=(SELECT auth.uid()) OR repo.is_owner() OR repo.has_permission('members.view',org_id));

CREATE OR REPLACE FUNCTION repo.supervisor_memberships_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'pg_catalog','repo'
AS $function$
DECLARE v_kind repo.org_kind; v_archived timestamptz;
BEGIN
 SELECT kind,archived_at INTO v_kind,v_archived FROM repo.orgs WHERE id=NEW.org_id;
 IF NOT FOUND OR v_kind<>'department' OR v_archived IS NOT NULL THEN
  RAISE EXCEPTION 'supervisors can only be assigned to active departments';
 END IF;
 RETURN NEW;
END
$function$;
DROP TRIGGER IF EXISTS supervisor_memberships_guard ON repo.supervisor_memberships;
CREATE TRIGGER supervisor_memberships_guard BEFORE INSERT OR UPDATE ON repo.supervisor_memberships
FOR EACH ROW EXECUTE FUNCTION repo.supervisor_memberships_guard();

CREATE UNIQUE INDEX IF NOT EXISTS memberships_one_manager_per_org
ON repo.memberships(org_id) WHERE role='admin';

CREATE OR REPLACE FUNCTION repo.memberships_admin_lock()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'pg_catalog','repo','auth'
AS $function$
DECLARE v_controlled boolean := current_user='postgres'
 AND current_setting('repo.allow_membership_hierarchy_change',true)='on';
BEGIN
 IF auth.uid() IS NOT NULL AND OLD.role='admin' AND NOT repo.is_platform_admin() AND NOT v_controlled THEN
  RAISE EXCEPTION 'only the immediate parent manager can transfer an administrator';
 END IF;
 RETURN COALESCE(NEW,OLD);
END
$function$;

CREATE OR REPLACE FUNCTION repo.memberships_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'pg_catalog','repo','auth'
AS $function$
DECLARE v_controlled boolean := current_user='postgres'
 AND current_setting('repo.allow_membership_hierarchy_change',true)='on';
BEGIN
 IF auth.uid() IS NOT NULL AND NOT repo.is_platform_admin() AND NOT v_controlled THEN
  IF NEW.role='admin' THEN RAISE EXCEPTION 'use the hierarchical leader assignment action'; END IF;
  IF NEW.can_publish THEN RAISE EXCEPTION 'only platform administrators can allow direct publishing'; END IF;
 END IF;
 RETURN NEW;
END
$function$;

CREATE OR REPLACE FUNCTION repo.protect_owner_membership()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'repo','public'
AS $function$
DECLARE u uuid := COALESCE(OLD.user_id,NEW.user_id);
DECLARE v_controlled boolean := current_user='postgres'
 AND current_setting('repo.allow_membership_hierarchy_change',true)='on';
BEGIN
 IF auth.uid() IS NOT NULL AND EXISTS(SELECT 1 FROM repo.platform_admins WHERE user_id=u AND is_owner)
    AND NOT v_controlled THEN
  RAISE EXCEPTION 'owner permissions cannot be changed through ordinary role editing';
 END IF;
 RETURN COALESCE(NEW,OLD);
END
$function$;

CREATE OR REPLACE FUNCTION repo.protect_owner_admin()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'pg_catalog','repo','auth'
AS $function$
DECLARE v_controlled boolean := current_user='postgres'
 AND current_setting('repo.allow_platform_owner_change',true)='on';
BEGIN
 IF auth.uid() IS NOT NULL AND OLD.is_owner AND NOT v_controlled THEN
  RAISE EXCEPTION 'ownership can only be changed through the protected ownership operation';
 END IF;
 RETURN COALESCE(NEW,OLD);
END
$function$;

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
  OR (
   p_min IN ('uploader'::repo.role_level,'moderator'::repo.role_level)
   AND EXISTS(
    SELECT 1 FROM repo.supervisor_memberships sm
    JOIN repo.orgs a ON a.id=sm.org_id JOIN repo.orgs t ON t.id=p_org
    WHERE sm.user_id=(SELECT auth.uid()) AND (t.path=a.path OR t.path LIKE a.path||'/%')
   )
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
  JOIN repo.orgs a ON a.id=sm.org_id JOIN repo.orgs t ON t.id=p_org
  JOIN repo.role_permission_defaults d ON d.role_key='supervisor' AND d.permission_key=p_permission AND d.enabled
  JOIN repo.permission_catalog c ON c.permission_key=d.permission_key AND c.is_active
  WHERE sm.user_id=p_user AND (t.path=a.path OR t.path LIKE a.path||'/%')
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

CREATE OR REPLACE FUNCTION repo.assign_org_leader(p_user uuid,p_org bigint,p_replace boolean DEFAULT false)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','repo','auth'
AS $function$
DECLARE v_parent bigint; v_kind repo.org_kind; v_archived timestamptz; v_current uuid;
BEGIN
 IF repo.blocked('all') THEN RAISE EXCEPTION 'not allowed'; END IF;
 IF p_user IS NULL OR p_org IS NULL THEN RAISE EXCEPTION 'missing user or organisation'; END IF;
 SELECT parent_id,kind,archived_at INTO v_parent,v_kind,v_archived FROM repo.orgs WHERE id=p_org;
 IF NOT FOUND OR v_archived IS NOT NULL OR v_kind='university' THEN
  RAISE EXCEPTION 'a leader can only be assigned to an active faculty or department';
 END IF;
 IF NOT repo.is_platform_admin() THEN
  IF v_parent IS NULL
    OR NOT EXISTS(SELECT 1 FROM repo.memberships WHERE user_id=auth.uid() AND org_id=v_parent AND role='admin')
    OR NOT repo.has_permission('members.assign_role',v_parent) THEN
   RAISE EXCEPTION 'only the immediate parent manager can appoint this leader';
  END IF;
 END IF;
 PERFORM repo.assert_can_manage(p_user,false);
 SELECT user_id INTO v_current FROM repo.memberships WHERE org_id=p_org AND role='admin' LIMIT 1;
 IF v_current=p_user THEN RETURN; END IF;
 IF v_current IS NOT NULL AND NOT COALESCE(p_replace,false) THEN
  RAISE EXCEPTION 'scope already has an assigned manager; confirm transfer to replace the current leader';
 END IF;
 PERFORM set_config('repo.allow_membership_hierarchy_change','on',true);
 DELETE FROM repo.supervisor_memberships WHERE user_id=p_user AND org_id=p_org;
 DELETE FROM repo.memberships WHERE user_id=p_user AND org_id=p_org AND role<>'admin';
 IF v_current IS NOT NULL THEN
  UPDATE repo.memberships SET user_id=p_user,can_publish=false
  WHERE user_id=v_current AND org_id=p_org AND role='admin';
 ELSE
  INSERT INTO repo.memberships(user_id,org_id,role,can_publish)
  VALUES(p_user,p_org,'admin'::repo.role_level,false);
 END IF;
 PERFORM set_config('repo.allow_membership_hierarchy_change','off',true);
 INSERT INTO repo.permission_audit_events(actor_id,target_user_id,org_id,event_type,role_key,old_value,new_value)
 VALUES(auth.uid(),p_user,p_org,'org_leader_assigned','admin',
  CASE WHEN v_current IS NULL THEN NULL ELSE jsonb_build_object('user_id',v_current) END,
  jsonb_build_object('user_id',p_user,'kind',v_kind::text,'parent_id',v_parent));
END
$function$;

CREATE OR REPLACE FUNCTION repo.set_user_role(p_user uuid,p_role text,p_org bigint DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','repo','public','auth'
AS $function$
DECLARE v_kind repo.org_kind; v_current_admin boolean; v_current_supervisor boolean;
BEGIN
 IF repo.blocked('all') THEN RAISE EXCEPTION 'not allowed'; END IF;
 IF p_user IS NULL THEN RAISE EXCEPTION 'missing target user'; END IF;
 IF p_role='member' THEN
  PERFORM repo.assert_can_manage(p_user,false);
  IF NOT repo.is_platform_admin() THEN
   RAISE EXCEPTION 'only the platform administrator can clear all roles; use scoped role removal';
  END IF;
  PERFORM set_config('repo.allow_membership_hierarchy_change','on',true);
  DELETE FROM repo.memberships WHERE user_id=p_user;
  DELETE FROM repo.supervisor_memberships WHERE user_id=p_user;
  PERFORM set_config('repo.allow_membership_hierarchy_change','off',true);
  RETURN;
 END IF;
 IF p_role='admin' THEN
  PERFORM repo.assign_org_leader(p_user,p_org,false);
  RETURN;
 END IF;
 IF p_role NOT IN ('uploader','moderator','supervisor') OR p_org IS NULL THEN
  RAISE EXCEPTION 'bad role or scope';
 END IF;
 PERFORM repo.assert_can_manage(p_user,false);
 SELECT kind INTO v_kind FROM repo.orgs WHERE id=p_org AND archived_at IS NULL;
 IF NOT FOUND OR v_kind='university' THEN RAISE EXCEPTION 'invalid organisation scope'; END IF;
 IF NOT repo.has_permission('members.assign_role',p_org) THEN
  RAISE EXCEPTION 'you are not allowed to assign roles in this scope';
 END IF;
 SELECT EXISTS(SELECT 1 FROM repo.memberships WHERE user_id=auth.uid() AND org_id=p_org AND role='admin')
 INTO v_current_admin;
 SELECT EXISTS(SELECT 1 FROM repo.supervisor_memberships WHERE user_id=auth.uid() AND org_id=p_org)
 INTO v_current_supervisor;
 IF p_role='supervisor' THEN
  IF v_kind<>'department' THEN RAISE EXCEPTION 'supervisors can only be assigned to departments'; END IF;
  IF NOT repo.is_platform_admin() AND NOT v_current_admin THEN
   RAISE EXCEPTION 'only the department head or platform administrator can appoint supervisors';
  END IF;
  IF EXISTS(SELECT 1 FROM repo.memberships WHERE user_id=p_user AND org_id=p_org AND role='admin') THEN
   RAISE EXCEPTION 'a department head cannot also be a supervisor in the same department';
  END IF;
  DELETE FROM repo.memberships WHERE user_id=p_user AND org_id=p_org
    AND role IN ('uploader'::repo.role_level,'moderator'::repo.role_level);
  INSERT INTO repo.supervisor_memberships(user_id,org_id,created_by)
  VALUES(p_user,p_org,auth.uid()) ON CONFLICT(user_id,org_id) DO NOTHING;
  INSERT INTO repo.permission_audit_events(actor_id,target_user_id,org_id,event_type,role_key,new_value)
  VALUES(auth.uid(),p_user,p_org,'supervisor_assigned','supervisor',jsonb_build_object('role','supervisor'));
  RETURN;
 END IF;
 IF EXISTS(SELECT 1 FROM repo.memberships WHERE user_id=p_user AND org_id=p_org AND role='admin') THEN
  RAISE EXCEPTION 'the department head cannot also be a reviewer or uploader in the same scope';
 END IF;
 IF EXISTS(SELECT 1 FROM repo.supervisor_memberships WHERE user_id=p_user AND org_id=p_org) THEN
  RAISE EXCEPTION 'the supervisor cannot also be assigned a reviewer/uploader role in the same scope';
 END IF;
 IF NOT repo.is_platform_admin() AND NOT (v_current_admin OR v_current_supervisor) THEN
  RAISE EXCEPTION 'only the department head or a supervisor in this same scope can assign reviewers/uploaders';
 END IF;
 INSERT INTO repo.memberships(user_id,org_id,role,can_publish)
 VALUES(p_user,p_org,p_role::repo.role_level,false)
 ON CONFLICT(user_id,org_id) DO UPDATE SET role=excluded.role,can_publish=false;
END
$function$;

CREATE OR REPLACE FUNCTION repo.remove_user_role(p_user uuid,p_org bigint)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','repo','auth'
AS $function$
DECLARE v_role repo.role_level; v_is_supervisor boolean; v_can_manage boolean; v_is_head boolean;
BEGIN
 IF repo.blocked('all') THEN RAISE EXCEPTION 'not allowed'; END IF;
 IF p_user IS NULL OR p_org IS NULL THEN RAISE EXCEPTION 'missing target or scope'; END IF;
 PERFORM repo.assert_can_manage(p_user,false);
 SELECT role INTO v_role FROM repo.memberships WHERE user_id=p_user AND org_id=p_org;
 SELECT EXISTS(SELECT 1 FROM repo.supervisor_memberships WHERE user_id=p_user AND org_id=p_org)
 INTO v_is_supervisor;
 IF v_role='admin' THEN
  RAISE EXCEPTION 'a scope head cannot be removed while assigned; appoint a replacement instead';
 END IF;
 IF repo.is_platform_admin() THEN
  v_can_manage:=true;
 ELSE
  SELECT EXISTS(SELECT 1 FROM repo.memberships WHERE user_id=auth.uid() AND org_id=p_org AND role='admin')
  INTO v_is_head;
  v_can_manage:=v_is_head;
  IF v_is_supervisor AND NOT v_is_head THEN
   RAISE EXCEPTION 'only the department head can remove a supervisor';
  END IF;
  IF NOT v_is_supervisor AND NOT v_is_head THEN
   SELECT EXISTS(SELECT 1 FROM repo.supervisor_memberships WHERE user_id=auth.uid() AND org_id=p_org)
   INTO v_can_manage;
  END IF;
 END IF;
 IF NOT v_can_manage THEN RAISE EXCEPTION 'you cannot remove roles outside your direct management scope'; END IF;
 IF v_is_supervisor THEN
  DELETE FROM repo.supervisor_memberships WHERE user_id=p_user AND org_id=p_org;
  INSERT INTO repo.permission_audit_events(actor_id,target_user_id,org_id,event_type,role_key,old_value)
  VALUES(auth.uid(),p_user,p_org,'scope_role_removed','supervisor',jsonb_build_object('role','supervisor'));
 ELSIF v_role IS NOT NULL THEN
  DELETE FROM repo.memberships WHERE user_id=p_user AND org_id=p_org;
  INSERT INTO repo.permission_audit_events(actor_id,target_user_id,org_id,event_type,role_key,old_value)
  VALUES(auth.uid(),p_user,p_org,'scope_role_removed',v_role::text,jsonb_build_object('role',v_role::text));
 END IF;
END
$function$;

CREATE OR REPLACE FUNCTION repo.set_platform_owner(p_user uuid,p_on boolean,p_keep_platform_admin boolean DEFAULT false)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','repo','auth'
AS $function$
DECLARE v_is_owner boolean; v_owner_count integer;
BEGIN
 IF NOT repo.is_owner() THEN RAISE EXCEPTION 'only an existing platform owner can change ownership'; END IF;
 IF p_user IS NULL OR p_on IS NULL THEN RAISE EXCEPTION 'missing target or ownership state'; END IF;
 SELECT COALESCE(bool_or(is_owner),false) INTO v_is_owner FROM repo.platform_admins WHERE user_id=p_user;
 IF p_on THEN
  IF v_is_owner THEN RETURN; END IF;
  INSERT INTO repo.platform_admins(user_id,is_owner) VALUES(p_user,true)
  ON CONFLICT(user_id) DO UPDATE SET is_owner=true;
  INSERT INTO repo.permission_audit_events(actor_id,target_user_id,event_type,role_key,old_value,new_value)
  VALUES(auth.uid(),p_user,'platform_owner_changed','owner',
    jsonb_build_object('is_owner',COALESCE(v_is_owner,false)),jsonb_build_object('is_owner',true));
  RETURN;
 END IF;
 IF NOT v_is_owner THEN RETURN; END IF;
 SELECT count(*) INTO v_owner_count FROM repo.platform_admins WHERE is_owner;
 IF v_owner_count<=1 THEN RAISE EXCEPTION 'the platform must retain at least one owner'; END IF;
 PERFORM set_config('repo.allow_platform_owner_change','on',true);
 IF COALESCE(p_keep_platform_admin,false) THEN
  UPDATE repo.platform_admins SET is_owner=false WHERE user_id=p_user AND is_owner;
 ELSE
  DELETE FROM repo.platform_admins WHERE user_id=p_user AND is_owner;
 END IF;
 PERFORM set_config('repo.allow_platform_owner_change','off',true);
 INSERT INTO repo.permission_audit_events(actor_id,target_user_id,event_type,role_key,old_value,new_value)
 VALUES(auth.uid(),p_user,'platform_owner_changed','owner',jsonb_build_object('is_owner',true),
   jsonb_build_object('is_owner',false,'kept_platform_admin',COALESCE(p_keep_platform_admin,false)));
END
$function$;

CREATE OR REPLACE FUNCTION repo.admin_users(
 p_q text DEFAULT '',p_limit integer DEFAULT 50,p_offset integer DEFAULT 0
)
RETURNS TABLE(
 id uuid,email text,full_name text,created_at timestamptz,last_sign_in_at timestamptz,
 is_owner boolean,is_super boolean,banned boolean,suspended_until timestamptz,
 no_download boolean,no_upload boolean,roles jsonb,total bigint
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog','repo','public','auth'
AS $function$
 WITH me AS (SELECT repo.is_owner() AS owner),
 scopes AS (SELECT * FROM repo.my_permission_scopes()),
 assignments AS (
  SELECT user_id,org_id FROM repo.memberships
  UNION SELECT user_id,org_id FROM repo.supervisor_memberships
  UNION SELECT user_id,org_id FROM repo.section_memberships
 ),
 base AS (
  SELECT u.id,u.email::text AS email,u.created_at,u.last_sign_in_at,
   EXISTS(
    SELECT 1 FROM assignments a JOIN repo.orgs assigned ON assigned.id=a.org_id
    JOIN scopes s ON 'members.view'=ANY(s.permissions)
    WHERE a.user_id=u.id AND (assigned.path=s.path OR assigned.path LIKE s.path||'/%')
   ) AS in_scope
  FROM auth.users u CROSS JOIN me
  WHERE (
   me.owner
   OR EXISTS(
    SELECT 1 FROM assignments a JOIN repo.orgs assigned ON assigned.id=a.org_id
    JOIN scopes s ON 'members.view'=ANY(s.permissions)
    WHERE a.user_id=u.id AND (assigned.path=s.path OR assigned.path LIKE s.path||'/%')
   )
   OR (
    COALESCE(trim(p_q),'')<>''
    AND lower(u.email)=lower(trim(p_q))
    AND EXISTS(SELECT 1 FROM scopes s WHERE 'members.assign_role'=ANY(s.permissions) OR 'members.manage_permissions'=ANY(s.permissions))
   )
  )
  AND (
   COALESCE(trim(p_q),'')=''
   OR u.email ILIKE '%'||trim(p_q)||'%'
   OR EXISTS(SELECT 1 FROM repo.profiles p WHERE p.id=u.id AND p.full_name ILIKE '%'||trim(p_q)||'%')
  )
 )
 SELECT b.id,b.email,p.full_name,b.created_at,
  CASE WHEN me.owner OR b.in_scope THEN b.last_sign_in_at END,
  COALESCE(a.is_owner,false),a.user_id IS NOT NULL,
  (COALESCE(st.banned,false) AND (me.owner OR b.in_scope)),
  CASE WHEN me.owner OR b.in_scope THEN st.suspended_until END,
  (COALESCE(st.no_download,false) AND (me.owner OR b.in_scope)),
  (COALESCE(st.no_upload,false) AND (me.owner OR b.in_scope)),
  COALESCE((
   SELECT jsonb_agg(jsonb_build_object(
    'org_id',rr.org_id,'org',rr.org_name,'path',rr.path,'kind',rr.kind,'role',rr.role,'can_publish',rr.can_publish
   ) ORDER BY rr.path,rr.role)
   FROM (
    SELECT m.org_id,o.name_ar org_name,o.path,o.kind::text kind,m.role::text role,m.can_publish
    FROM repo.memberships m JOIN repo.orgs o ON o.id=m.org_id WHERE m.user_id=b.id
    UNION ALL
    SELECT sm.org_id,o.name_ar,o.path,o.kind::text,'supervisor'::text,false
    FROM repo.supervisor_memberships sm JOIN repo.orgs o ON o.id=sm.org_id WHERE sm.user_id=b.id
   ) rr
   WHERE me.owner OR repo.has_permission('members.view',rr.org_id)
  ),'[]'::jsonb),
  count(*) OVER()
 FROM base b CROSS JOIN me
 LEFT JOIN repo.profiles p ON p.id=b.id
 LEFT JOIN repo.platform_admins a ON a.user_id=b.id
 LEFT JOIN repo.user_status st ON st.user_id=b.id
 ORDER BY (a.user_id IS NOT NULL) DESC,b.created_at DESC
 LIMIT LEAST(GREATEST(p_limit,1),100) OFFSET GREATEST(p_offset,0)
$function$;

CREATE OR REPLACE FUNCTION repo.management_tree()
RETURNS TABLE(
 org_id bigint,parent_id bigint,kind text,name_ar text,path text,
 leader_user_id uuid,leader_name text,leader_email text,supervisors jsonb
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog','repo','public','auth'
AS $function$
 SELECT o.id,o.parent_id,o.kind::text,o.name_ar,o.path,
  leader.user_id,lp.full_name,lu.email::text,
  COALESCE((
   SELECT jsonb_agg(jsonb_build_object('user_id',sm.user_id,'name',sp.full_name,'email',su.email)
     ORDER BY COALESCE(sp.full_name,su.email))
   FROM repo.supervisor_memberships sm
   JOIN auth.users su ON su.id=sm.user_id
   LEFT JOIN repo.profiles sp ON sp.id=sm.user_id
   WHERE sm.org_id=o.id
  ),'[]'::jsonb)
 FROM repo.orgs o
 LEFT JOIN repo.memberships leader ON leader.org_id=o.id AND leader.role='admin'
 LEFT JOIN auth.users lu ON lu.id=leader.user_id
 LEFT JOIN repo.profiles lp ON lp.id=leader.user_id
 WHERE o.kind<>'university' AND (repo.is_owner() OR repo.has_permission('members.view',o.id))
 ORDER BY o.path
$function$;

CREATE OR REPLACE FUNCTION repo.role_permission_matrix(p_role text)
RETURNS TABLE(permission_key text,category_key text,category_ar text,label_ar text,description_ar text,dangerous boolean,owner_only boolean,enabled boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog','repo','auth'
AS $function$
BEGIN
 IF NOT repo.is_owner() THEN RAISE EXCEPTION 'owner only'; END IF;
 IF p_role NOT IN ('uploader','moderator','supervisor','admin','content_editor','content_publisher','content_manager') THEN
  RAISE EXCEPTION 'invalid role template';
 END IF;
 RETURN QUERY
 SELECT c.permission_key,c.category_key,c.category_ar,c.label_ar,c.description_ar,c.dangerous,c.owner_only,COALESCE(d.enabled,false)
 FROM repo.permission_catalog c
 LEFT JOIN repo.role_permission_defaults d ON d.permission_key=c.permission_key AND d.role_key=p_role
 ORDER BY c.sort,c.permission_key;
END
$function$;

CREATE OR REPLACE FUNCTION repo.set_role_permission_default(p_role text,p_permission text,p_enabled boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','repo','auth'
AS $function$
DECLARE v_old boolean;
BEGIN
 IF NOT repo.is_owner() THEN RAISE EXCEPTION 'owner only'; END IF;
 IF p_role NOT IN ('uploader','moderator','supervisor','admin','content_editor','content_publisher','content_manager') THEN
  RAISE EXCEPTION 'invalid role template';
 END IF;
 IF p_enabled IS NULL OR NOT EXISTS(
  SELECT 1 FROM repo.permission_catalog WHERE permission_key=p_permission AND is_active AND NOT owner_only
 ) THEN RAISE EXCEPTION 'this permission is not yet active or cannot be assigned'; END IF;
 SELECT enabled INTO v_old FROM repo.role_permission_defaults WHERE role_key=p_role AND permission_key=p_permission;
 INSERT INTO repo.role_permission_defaults(role_key,permission_key,enabled,updated_by)
 VALUES(p_role,p_permission,p_enabled,auth.uid())
 ON CONFLICT(role_key,permission_key)
 DO UPDATE SET enabled=excluded.enabled,updated_by=excluded.updated_by,updated_at=now();
 INSERT INTO repo.permission_audit_events(actor_id,event_type,permission_key,role_key,old_value,new_value)
 VALUES(auth.uid(),'role_default_changed',p_permission,p_role,
  CASE WHEN v_old IS NULL THEN NULL ELSE jsonb_build_object('enabled',v_old) END,
  jsonb_build_object('enabled',p_enabled));
END
$function$;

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
  SELECT 1 FROM repo.memberships WHERE user_id=auth.uid() AND org_id=p_org AND role='admin'
 ) THEN
  RAISE EXCEPTION 'only the manager of this scope can assign editorial roles';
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
  SELECT 1 FROM repo.memberships WHERE user_id=auth.uid() AND org_id=p_org AND role='admin'
 ) THEN
  RAISE EXCEPTION 'only the manager of this scope can remove editorial roles';
 END IF;
 PERFORM repo.assert_can_manage(p_user,existing_role='manager');
 DELETE FROM repo.section_memberships WHERE user_id=p_user AND org_id=p_org AND section_key=p_section;
END
$function$;

CREATE OR REPLACE FUNCTION repo.set_platform_owner(p_user uuid,p_on boolean,p_keep_platform_admin boolean DEFAULT false)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','repo','auth'
AS $function$
DECLARE v_is_owner boolean; v_owner_count integer;
BEGIN
 IF NOT repo.is_owner() THEN RAISE EXCEPTION 'only an existing platform owner can change ownership'; END IF;
 IF p_user IS NULL OR p_on IS NULL THEN RAISE EXCEPTION 'missing target or ownership state'; END IF;
 SELECT COALESCE(bool_or(is_owner),false) INTO v_is_owner FROM repo.platform_admins WHERE user_id=p_user;
 IF p_on THEN
  IF v_is_owner THEN RETURN; END IF;
  INSERT INTO repo.platform_admins(user_id,is_owner) VALUES(p_user,true)
  ON CONFLICT(user_id) DO UPDATE SET is_owner=true;
  INSERT INTO repo.permission_audit_events(actor_id,target_user_id,event_type,role_key,old_value,new_value)
  VALUES(auth.uid(),p_user,'platform_owner_changed','owner',
   jsonb_build_object('is_owner',COALESCE(v_is_owner,false)),jsonb_build_object('is_owner',true));
  RETURN;
 END IF;
 IF NOT v_is_owner THEN RETURN; END IF;
 SELECT count(*) INTO v_owner_count FROM repo.platform_admins WHERE is_owner;
 IF v_owner_count<=1 THEN RAISE EXCEPTION 'the platform must retain at least one owner'; END IF;
 PERFORM set_config('repo.allow_platform_owner_change','on',true);
 IF COALESCE(p_keep_platform_admin,false) THEN
  UPDATE repo.platform_admins SET is_owner=false WHERE user_id=p_user AND is_owner;
 ELSE
  DELETE FROM repo.platform_admins WHERE user_id=p_user AND is_owner;
 END IF;
 PERFORM set_config('repo.allow_platform_owner_change','off',true);
 INSERT INTO repo.permission_audit_events(actor_id,target_user_id,event_type,role_key,old_value,new_value)
 VALUES(auth.uid(),p_user,'platform_owner_changed','owner',jsonb_build_object('is_owner',true),
  jsonb_build_object('is_owner',false,'kept_platform_admin',COALESCE(p_keep_platform_admin,false)));
END
$function$;

ALTER TABLE repo.role_permission_defaults DROP CONSTRAINT IF EXISTS role_permission_defaults_role_check;
ALTER TABLE repo.role_permission_defaults ADD CONSTRAINT role_permission_defaults_role_check
CHECK(role_key=ANY(ARRAY['uploader','moderator','supervisor','admin','content_editor','content_publisher','content_manager']::text[]));

INSERT INTO repo.role_permission_defaults(role_key,permission_key,enabled)
SELECT 'supervisor',permission_key,false FROM repo.permission_catalog
ON CONFLICT(role_key,permission_key) DO NOTHING;
UPDATE repo.role_permission_defaults SET enabled=permission_key IN (
 'orgs.view','items.view_all','items.review','items.approve','items.reject',
 'members.view','members.assign_role','members.revoke_role'
) WHERE role_key='supervisor';

ALTER TABLE repo.permission_audit_events DROP CONSTRAINT IF EXISTS permission_audit_events_event_type_check;
ALTER TABLE repo.permission_audit_events ADD CONSTRAINT permission_audit_events_event_type_check
CHECK(event_type=ANY(ARRAY[
 'user_permission_changed','role_default_changed','org_archived','org_restored','org_deleted','org_details_updated',
 'org_leader_assigned','supervisor_assigned','scope_role_removed','platform_owner_changed'
]::text[]));

REVOKE ALL ON FUNCTION repo.assign_org_leader(uuid,bigint,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION repo.assign_org_leader(uuid,bigint,boolean) TO authenticated;
REVOKE ALL ON FUNCTION repo.set_platform_owner(uuid,boolean,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION repo.set_platform_owner(uuid,boolean,boolean) TO authenticated;
REVOKE ALL ON FUNCTION repo.management_tree() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION repo.management_tree() TO authenticated;
