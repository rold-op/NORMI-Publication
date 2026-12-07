-- ============================================================================
-- seed_academic_structure.sql
-- Idempotent Seeder for NORMI Normalized Master Sections & Academic Hierarchy (A-Z)
-- Safe to run repeatedly: uses ON CONFLICT DO NOTHING
-- ============================================================================

-- 1. Master Section List (8 Unique Base Sections, Strictly Alphabetical A-Z)
INSERT INTO public.sections (name, category)
VALUES
  ('A',      'letter'),
  ('B',      'letter'),
  ('C',      'letter'),
  ('Beige',  'color'),
  ('Blue',   'color'),
  ('Green',  'color'),
  ('Red',    'color'),
  ('Yellow', 'color')
ON CONFLICT (name) DO NOTHING;

-- 2. Junior High School (Grade 7 - Grade 10) x 5 Color Sections (Beige - Yellow)
INSERT INTO public.academic_catalog (department, year_level, strand_or_course, section_id, section)
SELECT
  'Junior High'::public.academic_department,
  g.year_level,
  '',
  s.id,
  g.year_level || ' - ' || s.name
FROM (VALUES ('Grade 7'), ('Grade 8'), ('Grade 9'), ('Grade 10')) AS g(year_level)
JOIN public.sections s ON s.category = 'color'
ORDER BY g.year_level, s.name ASC
ON CONFLICT (department, year_level, strand_or_course, section) DO NOTHING;

-- 3a. Senior High School — Grade 11 (15 Sections across 5 Strands x A, B, C)
INSERT INTO public.academic_catalog (department, year_level, strand_or_course, section_id, section)
SELECT
  'Senior High'::public.academic_department,
  'Grade 11',
  st.strand,
  s.id,
  st.strand || ' - ' || s.name
FROM (VALUES ('ASSH'), ('B.E'), ('H.T'), ('ICT'), ('STEM')) AS st(strand)
JOIN public.sections s ON s.category = 'letter'
ORDER BY st.strand ASC, s.name ASC
ON CONFLICT (department, year_level, strand_or_course, section) DO NOTHING;

-- 3b. Senior High School — Grade 12 (18 Sections across 6 Strands x A, B, C)
INSERT INTO public.academic_catalog (department, year_level, strand_or_course, section_id, section)
SELECT
  'Senior High'::public.academic_department,
  'Grade 12',
  st.strand,
  s.id,
  st.strand || ' - ' || s.name
FROM (VALUES ('ABM'), ('GAS'), ('H.E'), ('HUMSS'), ('ICT'), ('STEM')) AS st(strand)
JOIN public.sections s ON s.category = 'letter'
ORDER BY st.strand ASC, s.name ASC
ON CONFLICT (department, year_level, strand_or_course, section) DO NOTHING;

-- 4. College Degree Programs (10 BS Programs x 1st Year - 4th Year, A-Z)
INSERT INTO public.academic_catalog (department, year_level, strand_or_course, section_id, section)
SELECT
  'College'::public.academic_department,
  y.year_level,
  c.course_name,
  NULL,
  ''
FROM (
  VALUES
    ('BS Business Administration - Major in Financial Management'),
    ('BS Business Administration - Major in Human Resource Development Management'),
    ('BS Business Administration - Marketing Management'),
    ('BS Criminology'),
    ('BS Elementary Education'),
    ('BS Hospitality Management'),
    ('BS Information Technology'),
    ('BS Secondary Education - Major in English'),
    ('BS Secondary Education - Major in Filipino'),
    ('BS Secondary Education - Major in Mathematics')
) AS c(course_name)
CROSS JOIN (VALUES ('1st Year'), ('2nd Year'), ('3rd Year'), ('4th Year')) AS y(year_level)
ORDER BY c.course_name ASC, y.year_level ASC
ON CONFLICT (department, year_level, strand_or_course, section) DO NOTHING;

-- 4b. Graduate Program (A-Z)
INSERT INTO public.academic_catalog (department, year_level, strand_or_course, section_id, section)
VALUES ('Masteral', 'Masteral', 'MAEd - Educational Management', NULL, '')
ON CONFLICT (department, year_level, strand_or_course, section) DO NOTHING;
