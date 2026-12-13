-- ============================================================================
-- Migration 018: High-Frequency Lookup & Composite Performance Indexes
-- Purpose: Eliminate sequential scans on 5,000+ student records, departmental
--          roster filters, alumni archive queries, and live RFID claim logs.
-- ============================================================================

-- 1. Students: deterministic sort & pagination index (ORDER BY last_name, id)
CREATE INDEX IF NOT EXISTS idx_students_last_name_id
  ON public.students (last_name ASC, id ASC);

-- 2. Student Academic Records: fast standalone 10-digit Student ID lookup
CREATE INDEX IF NOT EXISTS idx_records_department_student_id
  ON public.student_academic_records (department_student_id);

-- 3. Student Academic Records: composite filter index for (school_year_graduated, department)
CREATE INDEX IF NOT EXISTS idx_records_sy_department
  ON public.student_academic_records (school_year_graduated, department);

-- 4. Student Academic Records: course/strand filter index (College courses & SHS strands)
CREATE INDEX IF NOT EXISTS idx_records_course_or_strand
  ON public.student_academic_records (course_or_strand)
  WHERE course_or_strand IS NOT NULL;

-- 5. Student Academic Records: claiming KPI & pending/unclaimed aggregation index
CREATE INDEX IF NOT EXISTS idx_records_claiming_status
  ON public.student_academic_records (school_year_graduated, department, yearbook_claimed, school_papers_claimed);

-- 6. Claiming Logs: Dashboard recent claims per school year (ORDER BY claimed_at DESC)
CREATE INDEX IF NOT EXISTS idx_claiming_logs_sy_claimed_at
  ON public.claiming_logs (school_year, claimed_at DESC);

-- 7. Claiming Logs: fast lookup by institutional 10-digit Student ID
CREATE INDEX IF NOT EXISTS idx_claiming_logs_institutional_id
  ON public.claiming_logs (institutional_student_id);

-- 8. Yearbooks & School Papers: list ordering indexes
CREATE INDEX IF NOT EXISTS idx_yearbooks_school_year_desc
  ON public.yearbooks (school_year DESC);

CREATE INDEX IF NOT EXISTS idx_school_papers_created_at_desc
  ON public.school_papers (created_at DESC);

-- Refresh planner statistics immediately so Postgres chooses the new indexes
ANALYZE public.students;
ANALYZE public.student_academic_records;
ANALYZE public.claiming_logs;
ANALYZE public.yearbooks;
ANALYZE public.school_papers;
