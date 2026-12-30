-- Serialize leader transfers to avoid concurrent appointments racing each other.
CREATE OR REPLACE FUNCTION repo.assign_org_leader(p_user uuid,p_org bigint,p_replace boolean DEFAULT false)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','repo','auth'
AS $function$
DECLARE v_parent bigint; v_kind repo.org_kind; v_archived timestamptz; v_current uuid;
BEGIN
 IF repo.blocked('all') THEN RAISE EXCEPTION 'not allowed'; END IF;
 IF p_user IS NULL OR p_org IS NULL THEN RAISE EXCEPTION 'missing user or organisation'; END IF;
 SELECT parent_id,kind,archived_at INTO v_parent,v_kind,v_archived
 FROM repo.orgs WHERE id=p_org FOR UPDATE;
 IF NOT FOUND OR v_archived IS NOT NULL OR v_kind='university' THEN
  RAISE EXCEPTION 'a leader can only be assigned to an active faculty or department';
 END IF;
 IF NOT repo.is_platform_admin() THEN
  IF v_parent IS NULL
    OR NOT EXISTS(SELECT 1 FROM repo.memberships WHERE user_id=(SELECT auth.uid()) AND org_id=v_parent AND role='admin')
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
 VALUES((SELECT auth.uid()),p_user,p_org,'org_leader_assigned','admin',
  CASE WHEN v_current IS NULL THEN NULL ELSE jsonb_build_object('user_id',v_current) END,
  jsonb_build_object('user_id',p_user,'kind',v_kind::text,'parent_id',v_parent));
END
$function$;

-- Serialize ownership changes and re-check the actor after obtaining the lock.
-- This prevents two concurrent owners from removing each other and leaving zero owners.
CREATE OR REPLACE FUNCTION repo.set_platform_owner(p_user uuid,p_on boolean,p_keep_platform_admin boolean DEFAULT false)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','repo','auth'
AS $function$
DECLARE v_is_owner boolean; v_owner_count integer;
BEGIN
 LOCK TABLE repo.platform_admins IN SHARE ROW EXCLUSIVE MODE;
 IF NOT repo.is_owner() THEN RAISE EXCEPTION 'only an existing platform owner can change ownership'; END IF;
 IF p_user IS NULL OR p_on IS NULL THEN RAISE EXCEPTION 'missing target or ownership state'; END IF;
 SELECT COALESCE(bool_or(is_owner),false) INTO v_is_owner
 FROM repo.platform_admins WHERE user_id=p_user;
 IF p_on THEN
  IF v_is_owner THEN RETURN; END IF;
  INSERT INTO repo.platform_admins(user_id,is_owner) VALUES(p_user,true)
  ON CONFLICT(user_id) DO UPDATE SET is_owner=true;
  INSERT INTO repo.permission_audit_events(actor_id,target_user_id,event_type,role_key,old_value,new_value)
  VALUES((SELECT auth.uid()),p_user,'platform_owner_changed','owner',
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
 VALUES((SELECT auth.uid()),p_user,'platform_owner_changed','owner',jsonb_build_object('is_owner',true),
   jsonb_build_object('is_owner',false,'kept_platform_admin',COALESCE(p_keep_platform_admin,false)));
END
$function$;

ALTER TABLE repo.supervisor_memberships
 DROP CONSTRAINT IF EXISTS supervisor_memberships_org_id_fkey;
ALTER TABLE repo.supervisor_memberships
 ADD CONSTRAINT supervisor_memberships_org_id_fkey
 FOREIGN KEY(org_id) REFERENCES repo.orgs(id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS supervisor_memberships_created_by_idx
 ON repo.supervisor_memberships(created_by);

REVOKE ALL ON FUNCTION repo.assign_org_leader(uuid,bigint,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION repo.assign_org_leader(uuid,bigint,boolean) TO authenticated;
REVOKE ALL ON FUNCTION repo.set_platform_owner(uuid,boolean,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION repo.set_platform_owner(uuid,boolean,boolean) TO authenticated;
