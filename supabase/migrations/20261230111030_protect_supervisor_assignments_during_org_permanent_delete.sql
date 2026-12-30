
CREATE OR REPLACE FUNCTION repo.delete_org_safely(p_org bigint)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog','repo','auth'
AS $function$
DECLARE v_path text;
BEGIN
  IF NOT repo.is_owner() THEN RAISE EXCEPTION 'owner only'; END IF;
  SELECT path INTO v_path FROM repo.orgs WHERE id=p_org AND archived_at IS NOT NULL;
  IF v_path IS NULL THEN
    RAISE EXCEPTION 'organization not found or it must be archived before permanent deletion';
  END IF;
  IF EXISTS(SELECT 1 FROM repo.orgs WHERE path LIKE v_path || '/%') THEN
    RAISE EXCEPTION 'cannot permanently delete: organization has child departments or sub-organizations; archive it instead';
  END IF;
  IF EXISTS(SELECT 1 FROM repo.items WHERE org_id=p_org OR faculty_id=p_org OR root_id=p_org) THEN
    RAISE EXCEPTION 'cannot permanently delete: academic materials are linked; archive or move the data first';
  END IF;
  IF EXISTS(SELECT 1 FROM repo.memberships WHERE org_id=p_org) THEN
    RAISE EXCEPTION 'cannot permanently delete: administrators or members are assigned; remove/reassign them first';
  END IF;
  IF EXISTS(SELECT 1 FROM repo.supervisor_memberships WHERE org_id=p_org) THEN
    RAISE EXCEPTION 'cannot permanently delete: department supervisors are assigned; reassign or remove them first';
  END IF;
  IF EXISTS(SELECT 1 FROM repo.section_memberships WHERE org_id=p_org) THEN
    RAISE EXCEPTION 'cannot permanently delete: content responsibilities are assigned; reassign them first';
  END IF;
  IF EXISTS(SELECT 1 FROM repo.section_content WHERE org_id=p_org) THEN
    RAISE EXCEPTION 'cannot permanently delete: editorial content exists; archive the organization instead';
  END IF;
  IF EXISTS(SELECT 1 FROM repo.collections c JOIN repo.items i ON i.collection_id=c.id WHERE c.org_id=p_org) THEN
    RAISE EXCEPTION 'cannot permanently delete: collections contain materials';
  END IF;

  INSERT INTO repo.permission_audit_events(actor_id,event_type,details)
  VALUES((SELECT auth.uid()),'org_deleted',jsonb_build_object('org_id',p_org,'path',v_path));
  DELETE FROM repo.collections WHERE org_id=p_org;
  DELETE FROM repo.orgs WHERE id=p_org;
END
$function$;
