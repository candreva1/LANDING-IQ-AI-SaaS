CREATE OR REPLACE FUNCTION prevent_published_template_version_content_change()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.status = 'published' AND (
    NEW.template_id IS DISTINCT FROM OLD.template_id OR
    NEW.version IS DISTINCT FROM OLD.version OR
    NEW.schema_version IS DISTINCT FROM OLD.schema_version OR
    NEW.manifest IS DISTINCT FROM OLD.manifest OR
    NEW.created_by_admin_id IS DISTINCT FROM OLD.created_by_admin_id OR
    NEW.created_at IS DISTINCT FROM OLD.created_at
  ) THEN
    RAISE EXCEPTION 'Published template version content is immutable';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS template_versions_immutable_content ON template_versions;
CREATE TRIGGER template_versions_immutable_content
BEFORE UPDATE ON template_versions
FOR EACH ROW
EXECUTE FUNCTION prevent_published_template_version_content_change();

CREATE OR REPLACE FUNCTION prevent_published_template_version_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.status = 'published' THEN
    RAISE EXCEPTION 'Published template versions cannot be deleted';
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS template_versions_no_published_delete ON template_versions;
CREATE TRIGGER template_versions_no_published_delete
BEFORE DELETE ON template_versions
FOR EACH ROW
EXECUTE FUNCTION prevent_published_template_version_delete();