-- ============================================================================
-- 001_create_enums_and_students.sql
-- Norminian Publication Office Management & Graduation Archive System
-- Northern Mindanao Colleges, Inc. (NORMI) — Est. 1946 (Domus Excellentia)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'academic_department') THEN
    CREATE TYPE public.academic_department AS ENUM (
      'Kinder',
      'Elementary',
      'Junior High',
      'Senior High',
      'College',
      'Masteral'
    );
  END IF;
END $$;

-- Shared updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Table 1: students (Master Person Profile)
-- A student progressing from Kinder -> Masteral retains one master identity.
CREATE TABLE IF NOT EXISTS public.students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name VARCHAR(100) NOT NULL,
  middle_initial VARCHAR(10),
  last_name VARCHAR(100) NOT NULL,
  address TEXT NOT NULL,
  phone_number VARCHAR(30),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_students_identity_match
  ON public.students (
    lower(trim(first_name)),
    lower(trim(COALESCE(middle_initial, ''))),
    lower(trim(last_name))
  );

DROP TRIGGER IF EXISTS trg_students_updated_at ON public.students;
CREATE TRIGGER trg_students_updated_at
  BEFORE UPDATE ON public.students
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Table 2: student_academic_records (Per-Level Enrollment & Graduation History)
CREATE TABLE IF NOT EXISTS public.student_academic_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  department public.academic_department NOT NULL,
  department_student_id VARCHAR(50) NOT NULL,
  course_or_strand VARCHAR(150),
  year_level VARCHAR(50) NOT NULL,
  school_year_graduated VARCHAR(20),
  photo_url TEXT,
  photo_size_kb INT CHECK (photo_size_kb IS NULL OR photo_size_kb >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT uq_department_student_id UNIQUE (department, department_student_id),

  -- Six-Tier Graduating Portrait Gating enforced at the database layer
  CONSTRAINT enforce_graduating_photo_rule CHECK (
    photo_url IS NULL
    OR (
      (department = 'Kinder'      AND year_level = 'Kinder') OR
      (department = 'Elementary'  AND year_level = 'Grade 6') OR
      (department = 'Junior High' AND year_level = 'Grade 10') OR
      (department = 'Senior High' AND year_level = 'Grade 12') OR
      (department = 'College'     AND year_level = '4th Year') OR
      (department = 'Masteral'    AND year_level = 'Masteral')
    )
  )
);

CREATE INDEX IF NOT EXISTS idx_records_student_id
  ON public.student_academic_records (student_id);

CREATE INDEX IF NOT EXISTS idx_records_dept_year
  ON public.student_academic_records (department, year_level);

CREATE INDEX IF NOT EXISTS idx_records_sy_graduated
  ON public.student_academic_records (school_year_graduated);

DROP TRIGGER IF EXISTS trg_records_updated_at ON public.student_academic_records;
CREATE TRIGGER trg_records_updated_at
  BEFORE UPDATE ON public.student_academic_records
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();
