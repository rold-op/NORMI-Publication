-- ============================================================================
-- 006_harden_rls_and_private_rbac_helpers.sql
-- Move SECURITY DEFINER RBAC helpers into non-exposed `private` schema and
-- split FOR ALL policies into INSERT/UPDATE/DELETE to avoid redundant SELECT checks
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.is_active_board_member()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.editorial_board
    WHERE auth_user_id = (SELECT auth.uid())
      AND status = 'Active'
  );
$$;

CREATE OR REPLACE FUNCTION private.has_board_permission(permission_name TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.editorial_board
    WHERE auth_user_id = (SELECT auth.uid())
      AND status = 'Active'
      AND (
        is_admin = true
        OR (permission_name = 'can_import_csv'       AND can_import_csv = true)
        OR (permission_name = 'can_upload_photos'    AND can_upload_photos = true)
        OR (permission_name = 'can_publish_editions' AND can_publish_editions = true)
      )
  );
$$;

REVOKE EXECUTE ON FUNCTION private.is_active_board_member() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_active_board_member() TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION private.has_board_permission(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.has_board_permission(TEXT) TO authenticated, service_role;

-- Update SELECT policies to reference private.*
ALTER POLICY "Active board reads students" ON public.students
  USING (private.is_active_board_member());
ALTER POLICY "Active board reads academic records" ON public.student_academic_records
  USING (private.is_active_board_member());
ALTER POLICY "Active board reads yearbooks" ON public.yearbooks
  USING (private.is_active_board_member());
ALTER POLICY "Active board reads school papers" ON public.school_papers
  USING (private.is_active_board_member());
ALTER POLICY "Active board reads editorial board" ON public.editorial_board
  USING (private.is_active_board_member());
ALTER POLICY "Active board reads audit logs" ON public.editorial_audit_logs
  USING (private.is_active_board_member());
ALTER POLICY "Board members can read sections" ON public.sections
  USING (private.is_active_board_member());
ALTER POLICY "Board members can read academic_catalog" ON public.academic_catalog
  USING (private.is_active_board_member());

-- Update students & student_academic_records write policies
ALTER POLICY "CSV import or Admin inserts students" ON public.students
  WITH CHECK (private.has_board_permission('can_import_csv'));
ALTER POLICY "CSV import or Admin updates students" ON public.students
  USING (private.has_board_permission('can_import_csv'))
  WITH CHECK (private.has_board_permission('can_import_csv'));
ALTER POLICY "Admin deletes students" ON public.students
  USING (private.has_board_permission('is_admin'));

ALTER POLICY "CSV import or Admin inserts academic records" ON public.student_academic_records
  WITH CHECK (private.has_board_permission('can_import_csv'));
ALTER POLICY "Portrait team or CSV import updates academic records" ON public.student_academic_records
  USING (private.has_board_permission('can_import_csv') OR private.has_board_permission('can_upload_photos'))
  WITH CHECK (private.has_board_permission('can_import_csv') OR private.has_board_permission('can_upload_photos'));
ALTER POLICY "Admin deletes academic records" ON public.student_academic_records
  USING (private.has_board_permission('is_admin'));

ALTER POLICY "Active board appends audit logs" ON public.editorial_audit_logs
  WITH CHECK (private.is_active_board_member());

-- Replace FOR ALL policies with INSERT/UPDATE/DELETE to eliminate multiple permissive SELECT policies
DROP POLICY IF EXISTS "Publishers or Admin manage yearbooks" ON public.yearbooks;
CREATE POLICY "Publishers or Admin insert yearbooks" ON public.yearbooks
  FOR INSERT TO authenticated WITH CHECK (private.has_board_permission('can_publish_editions'));
CREATE POLICY "Publishers or Admin update yearbooks" ON public.yearbooks
  FOR UPDATE TO authenticated USING (private.has_board_permission('can_publish_editions')) WITH CHECK (private.has_board_permission('can_publish_editions'));
CREATE POLICY "Publishers or Admin delete yearbooks" ON public.yearbooks
  FOR DELETE TO authenticated USING (private.has_board_permission('can_publish_editions'));

DROP POLICY IF EXISTS "Publishers or Admin manage school papers" ON public.school_papers;
CREATE POLICY "Publishers or Admin insert school papers" ON public.school_papers
  FOR INSERT TO authenticated WITH CHECK (private.has_board_permission('can_publish_editions'));
CREATE POLICY "Publishers or Admin update school papers" ON public.school_papers
  FOR UPDATE TO authenticated USING (private.has_board_permission('can_publish_editions')) WITH CHECK (private.has_board_permission('can_publish_editions'));
CREATE POLICY "Publishers or Admin delete school papers" ON public.school_papers
  FOR DELETE TO authenticated USING (private.has_board_permission('can_publish_editions'));

DROP POLICY IF EXISTS "Admin manages editorial board" ON public.editorial_board;
CREATE POLICY "Admin inserts editorial board" ON public.editorial_board
  FOR INSERT TO authenticated WITH CHECK (private.has_board_permission('is_admin'));
CREATE POLICY "Admin updates editorial board" ON public.editorial_board
  FOR UPDATE TO authenticated USING (private.has_board_permission('is_admin')) WITH CHECK (private.has_board_permission('is_admin'));
CREATE POLICY "Admin deletes editorial board" ON public.editorial_board
  FOR DELETE TO authenticated USING (private.has_board_permission('is_admin'));

DROP POLICY IF EXISTS "Admins can manage sections" ON public.sections;
CREATE POLICY "Admins insert sections" ON public.sections
  FOR INSERT TO authenticated WITH CHECK (private.has_board_permission('is_admin'));
CREATE POLICY "Admins update sections" ON public.sections
  FOR UPDATE TO authenticated USING (private.has_board_permission('is_admin')) WITH CHECK (private.has_board_permission('is_admin'));
CREATE POLICY "Admins delete sections" ON public.sections
  FOR DELETE TO authenticated USING (private.has_board_permission('is_admin'));

DROP POLICY IF EXISTS "Admins can manage academic_catalog" ON public.academic_catalog;
CREATE POLICY "Admins insert academic_catalog" ON public.academic_catalog
  FOR INSERT TO authenticated WITH CHECK (private.has_board_permission('is_admin'));
CREATE POLICY "Admins update academic_catalog" ON public.academic_catalog
  FOR UPDATE TO authenticated USING (private.has_board_permission('is_admin')) WITH CHECK (private.has_board_permission('is_admin'));
CREATE POLICY "Admins delete academic_catalog" ON public.academic_catalog
  FOR DELETE TO authenticated USING (private.has_board_permission('is_admin'));

-- Update storage.objects policies to reference private.*
ALTER POLICY "Active board reads graduation portraits" ON storage.objects
  USING (bucket_id = 'graduation-photos' AND private.is_active_board_member());
ALTER POLICY "Authorized uploaders write JPEG portraits" ON storage.objects
  WITH CHECK (bucket_id = 'graduation-photos' AND private.has_board_permission('can_upload_photos'));
ALTER POLICY "Authorized uploaders update JPEG portraits" ON storage.objects
  USING (bucket_id = 'graduation-photos' AND private.has_board_permission('can_upload_photos'));
ALTER POLICY "Admin deletes graduation portraits" ON storage.objects
  USING (bucket_id = 'graduation-photos' AND private.has_board_permission('is_admin'));

-- Drop exposed public SECURITY DEFINER functions now that all policies use private.*
DROP FUNCTION IF EXISTS public.is_active_board_member();
DROP FUNCTION IF EXISTS public.has_board_permission(TEXT);
