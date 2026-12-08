-- Add formal graduate verification columns to student_academic_records
-- and create a strictly gated alumni_archive_view enforcing BOTH:
--   1. is_verified = true
--   2. photo_url IS NOT NULL AND trim(photo_url) <> ''
--   3. department IN ('Elementary', 'Junior High', 'Senior High', 'College')

ALTER TABLE public.student_academic_records
  ADD COLUMN IF NOT EXISTS is_verified BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ NULL;

CREATE INDEX IF NOT EXISTS idx_records_alumni_verified
  ON public.student_academic_records (is_verified, department, school_year_graduated)
  WHERE is_verified = true AND photo_url IS NOT NULL;

CREATE OR REPLACE VIEW public.alumni_archive_view
WITH (security_invoker = true) AS
SELECT
  r.id,
  r.student_id,
  r.department_student_id AS institutional_student_id,
  trim(concat_ws(' ', s.first_name, NULLIF(s.middle_initial, ''), s.last_name)) AS full_name,
  s.first_name,
  s.middle_initial,
  s.last_name,
  r.department,
  CASE WHEN r.department = 'Senior High' THEN r.course_or_strand ELSE NULL END AS strand,
  CASE WHEN r.department = 'College' THEN r.course_or_strand ELSE NULL END AS course,
  r.course_or_strand,
  r.section,
  r.year_level,
  r.school_year_graduated,
  CASE
    WHEN r.school_year_graduated ~ '^\d{4}-\d{4}$'
      THEN split_part(r.school_year_graduated, '-', 2)::INTEGER
    ELSE NULL
  END AS year_graduated,
  r.photo_url AS portrait_url,
  r.photo_size_kb,
  r.is_verified,
  r.verified_at
FROM public.student_academic_records r
JOIN public.students s ON s.id = r.student_id
WHERE r.is_verified = true
  AND r.photo_url IS NOT NULL
  AND trim(r.photo_url) <> ''
  AND r.department IN ('Elementary', 'Junior High', 'Senior High', 'College');
