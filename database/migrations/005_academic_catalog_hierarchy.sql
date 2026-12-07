-- ============================================================================
-- 005_academic_catalog_hierarchy.sql
-- Normalized Master Section Lookup (A, B, C, Beige, Blue, Green, Red, Yellow)
-- & Standardized Academic Hierarchy: Department -> Year Level -> Strand/Course -> Section
-- ============================================================================

-- 1. Ensure students.gender and student_academic_records.section exist
ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS gender VARCHAR(20)
  CHECK (gender IS NULL OR gender IN ('Male', 'Female'));

ALTER TABLE public.student_academic_records
  ADD COLUMN IF NOT EXISTS section VARCHAR(100);

CREATE INDEX IF NOT EXISTS idx_records_section
  ON public.student_academic_records(section);

-- 2. Normalized Master Section Lookup Table (8 unique base sections, A-Z)
CREATE TABLE IF NOT EXISTS public.sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(50) NOT NULL UNIQUE,
  category VARCHAR(20) NOT NULL CHECK (category IN ('letter', 'color')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sections_name_az
  ON public.sections(name ASC);

-- 3. Relational Academic Catalog Table
--    Department -> Grade / Year Level -> Strand / Course -> Section (linked to public.sections)
CREATE TABLE IF NOT EXISTS public.academic_catalog (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  department public.academic_department NOT NULL,
  year_level VARCHAR(50) NOT NULL,
  strand_or_course VARCHAR(180) NOT NULL DEFAULT '',
  section_id UUID REFERENCES public.sections(id) ON DELETE RESTRICT,
  section VARCHAR(100) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_academic_catalog_entry UNIQUE (department, year_level, strand_or_course, section)
);

CREATE INDEX IF NOT EXISTS idx_academic_catalog_hierarchy_az
  ON public.academic_catalog(department, year_level, strand_or_course ASC, section ASC);

CREATE INDEX IF NOT EXISTS idx_academic_catalog_section_id
  ON public.academic_catalog(section_id);

-- 4. Row-Level Security for sections & academic_catalog
ALTER TABLE public.sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_catalog ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Board members can read sections" ON public.sections;
CREATE POLICY "Board members can read sections"
  ON public.sections
  FOR SELECT
  TO authenticated
  USING (public.is_active_board_member());

DROP POLICY IF EXISTS "Admins can manage sections" ON public.sections;
CREATE POLICY "Admins can manage sections"
  ON public.sections
  FOR ALL
  TO authenticated
  USING (public.has_board_permission('is_admin'))
  WITH CHECK (public.has_board_permission('is_admin'));

DROP POLICY IF EXISTS "Board members can read academic_catalog" ON public.academic_catalog;
CREATE POLICY "Board members can read academic_catalog"
  ON public.academic_catalog
  FOR SELECT
  TO authenticated
  USING (public.is_active_board_member());

DROP POLICY IF EXISTS "Admins can manage academic_catalog" ON public.academic_catalog;
CREATE POLICY "Admins can manage academic_catalog"
  ON public.academic_catalog
  FOR ALL
  TO authenticated
  USING (public.has_board_permission('is_admin'))
  WITH CHECK (public.has_board_permission('is_admin'));
