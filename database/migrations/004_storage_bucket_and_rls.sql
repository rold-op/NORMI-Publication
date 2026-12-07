-- ============================================================================
-- 004_storage_bucket_and_rls.sql
-- Supabase Storage (`graduation-photos`) & 4-Tier Row-Level Security Policies
-- ============================================================================

-- Enable RLS on all core tables
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_academic_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.yearbooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_papers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.editorial_board ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.editorial_audit_logs ENABLE ROW LEVEL SECURITY;

-- Tier 1-4: Active Editorial Board members may read archival records
CREATE POLICY "Active board reads students"
  ON public.students FOR SELECT
  TO authenticated
  USING (public.is_active_board_member());

CREATE POLICY "Active board reads academic records"
  ON public.student_academic_records FOR SELECT
  TO authenticated
  USING (public.is_active_board_member());

CREATE POLICY "Active board reads yearbooks"
  ON public.yearbooks FOR SELECT
  TO authenticated
  USING (public.is_active_board_member());

CREATE POLICY "Active board reads school papers"
  ON public.school_papers FOR SELECT
  TO authenticated
  USING (public.is_active_board_member());

CREATE POLICY "Active board reads editorial board"
  ON public.editorial_board FOR SELECT
  TO authenticated
  USING (public.is_active_board_member());

CREATE POLICY "Active board reads audit logs"
  ON public.editorial_audit_logs FOR SELECT
  TO authenticated
  USING (public.is_active_board_member());

-- Tier 1 & Tier 2: CSV Import / Full Admin manage students
CREATE POLICY "CSV import or Admin inserts students"
  ON public.students FOR INSERT
  TO authenticated
  WITH CHECK (public.has_board_permission('can_import_csv'));

CREATE POLICY "CSV import or Admin updates students"
  ON public.students FOR UPDATE
  TO authenticated
  USING (public.has_board_permission('can_import_csv'))
  WITH CHECK (public.has_board_permission('can_import_csv'));

CREATE POLICY "Admin deletes students"
  ON public.students FOR DELETE
  TO authenticated
  USING (public.has_board_permission('is_admin'));

-- Tier 1, 2, 3: Academic records & portrait updates
CREATE POLICY "CSV import or Admin inserts academic records"
  ON public.student_academic_records FOR INSERT
  TO authenticated
  WITH CHECK (public.has_board_permission('can_import_csv'));

CREATE POLICY "Portrait team or CSV import updates academic records"
  ON public.student_academic_records FOR UPDATE
  TO authenticated
  USING (
    public.has_board_permission('can_import_csv')
    OR public.has_board_permission('can_upload_photos')
  )
  WITH CHECK (
    public.has_board_permission('can_import_csv')
    OR public.has_board_permission('can_upload_photos')
  );

CREATE POLICY "Admin deletes academic records"
  ON public.student_academic_records FOR DELETE
  TO authenticated
  USING (public.has_board_permission('is_admin'));

-- Tier 1 & Tier 2: Yearbooks & School Papers
CREATE POLICY "Publishers or Admin manage yearbooks"
  ON public.yearbooks FOR ALL
  TO authenticated
  USING (public.has_board_permission('can_publish_editions'))
  WITH CHECK (public.has_board_permission('can_publish_editions'));

CREATE POLICY "Publishers or Admin manage school papers"
  ON public.school_papers FOR ALL
  TO authenticated
  USING (public.has_board_permission('can_publish_editions'))
  WITH CHECK (public.has_board_permission('can_publish_editions'));

-- Tier 1 Only: Editorial Board governance & RBAC permissions
CREATE POLICY "Admin manages editorial board"
  ON public.editorial_board FOR ALL
  TO authenticated
  USING (public.has_board_permission('is_admin'))
  WITH CHECK (public.has_board_permission('is_admin'));

-- Audit Logs: Active board appends entries
CREATE POLICY "Active board appends audit logs"
  ON public.editorial_audit_logs FOR INSERT
  TO authenticated
  WITH CHECK (public.is_active_board_member());

-- ============================================================================
-- Supabase Storage Bucket: graduation-photos (JPEG only, 1 MB ceiling)
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'graduation-photos',
  'graduation-photos',
  false,
  1048576,
  ARRAY['image/jpeg']
)
ON CONFLICT (id) DO UPDATE
SET
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY "Active board reads graduation portraits"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'graduation-photos'
    AND public.is_active_board_member()
  );

CREATE POLICY "Authorized uploaders write JPEG portraits"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'graduation-photos'
    AND public.has_board_permission('can_upload_photos')
  );

CREATE POLICY "Authorized uploaders update JPEG portraits"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'graduation-photos'
    AND public.has_board_permission('can_upload_photos')
  );

CREATE POLICY "Admin deletes graduation portraits"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'graduation-photos'
    AND public.has_board_permission('is_admin')
  );
