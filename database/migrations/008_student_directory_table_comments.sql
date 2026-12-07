-- ============================================================================
-- 008_student_directory_table_comments.sql
-- Standardizes module naming to "Student Directory" in Supabase Table Editor metadata
-- ============================================================================

COMMENT ON TABLE public.students IS 'Student Directory — Master Student Profile';
COMMENT ON TABLE public.student_academic_records IS 'Student Directory — Per-Level Enrollment & Graduating Portrait Records';

UPDATE public.editorial_audit_logs
SET action = replace(action, 'Student List & Photos', 'Student Directory')
WHERE action LIKE '%Student List & Photos%';
