-- ============================================================================
-- seed_normi_archive.sql
-- Sample Archival Seed Data for Northern Mindanao Colleges, Inc. (NORMI)
-- ============================================================================

-- Clear existing seed data safely if re-running in staging
-- TRUNCATE public.editorial_audit_logs, public.student_academic_records, public.students, public.yearbooks, public.school_papers, public.editorial_board RESTART IDENTITY CASCADE;

WITH inserted_students AS (
  INSERT INTO public.students (id, first_name, middle_initial, last_name, gender, address, phone_number)
  VALUES
    ('11111111-1111-4111-8111-000000000001', 'Clarisse', 'M.', 'Dalisay', 'Female', 'Purok 4, Poblacion, Cabadbaran City, Agusan del Norte', '0917-442-8190'),
    ('11111111-1111-4111-8111-000000000002', 'Rafael', 'T.', 'Alcantara', 'Male', 'Brgy. 9, Cabadbaran City, Agusan del Norte', '0918-335-1024'),
    ('11111111-1111-4111-8111-000000000003', 'Marielle', 'L.', 'Villanueva', 'Female', 'Tolosa, Cabadbaran City, Agusan del Norte', '0927-819-3302'),
    ('11111111-1111-4111-8111-000000000004', 'Jerome', 'P.', 'Sarmiento', 'Male', 'La Union, Cabadbaran City, Agusan del Norte', '0995-210-4487'),
    ('11111111-1111-4111-8111-000000000005', 'Beatrice', 'A.', 'Magno', 'Female', 'Sanghan, Cabadbaran City, Agusan del Norte', '0916-708-5519'),
    ('11111111-1111-4111-8111-000000000006', 'Lorenzo', 'R.', 'Bautista', 'Male', 'Comagascas, Cabadbaran City, Agusan del Norte', '0939-612-8840'),
    ('11111111-1111-4111-8111-000000000007', 'Hannah', 'C.', 'Ocampo', 'Female', 'Brgy. 2, Cabadbaran City, Agusan del Norte', '0908-554-1923'),
    ('11111111-1111-4111-8111-000000000008', 'Paolo', 'D.', 'Navarro', 'Male', 'Kauswagan, Cabadbaran City, Agusan del Norte', '0917-889-4120'),
    ('11111111-1111-4111-8111-000000000009', 'Therese', 'V.', 'Ramos', 'Female', 'Soriano, Cabadbaran City, Agusan del Norte', '0926-341-7790'),
    ('11111111-1111-4111-8111-000000000010', 'Miguel', 'S.', 'Quintos', 'Male', 'Brgy. 6, Cabadbaran City, Agusan del Norte', '0945-901-2345')
  ON CONFLICT (id) DO NOTHING
  RETURNING id
)
INSERT INTO public.student_academic_records (student_id, department, department_student_id, course_or_strand, section, year_level, school_year_graduated, photo_url, photo_size_kb)
VALUES
  -- Homegrown Norminian 1: Clarisse M. Dalisay (Kinder -> Elementary -> Junior High -> Senior High -> College)
  ('11111111-1111-4111-8111-000000000001', 'Kinder',      'K-2013-0042',   'Early Childhood',                                        NULL,               'Kinder',   '2012-2013', NULL, NULL),
  ('11111111-1111-4111-8111-000000000001', 'Elementary',  'E-2019-0109',   'General Elementary',                                     NULL,               'Grade 6',  '2018-2019', NULL, NULL),
  ('11111111-1111-4111-8111-000000000001', 'Junior High', 'JHS-2023-0218', 'Basic Education Curriculum',                             'Grade 10 - Green', 'Grade 10', '2022-2023', NULL, NULL),
  ('11111111-1111-4111-8111-000000000001', 'Senior High', 'SHS-2025-0087', 'STEM',                                                   'STEM - A',         'Grade 12', '2024-2025', NULL, NULL),
  ('11111111-1111-4111-8111-000000000001', 'College',     'COL-2026-0314', 'BS Information Technology',                              NULL,               '4th Year', '2025-2026', NULL, NULL),

  -- Homegrown Norminian 2: Rafael T. Alcantara (Senior High -> College -> Masteral)
  ('11111111-1111-4111-8111-000000000002', 'Senior High', 'SHS-2020-0031', 'HUMSS',                                                  'HUMSS - A',        'Grade 12', '2019-2020', NULL, NULL),
  ('11111111-1111-4111-8111-000000000002', 'College',     'COL-2024-0118', 'BS Secondary Education - Major in English',              NULL,               '4th Year', '2023-2024', NULL, NULL),
  ('11111111-1111-4111-8111-000000000002', 'Masteral',    'MA-2026-0019',  'MAEd - Educational Management',                          NULL,               'Masteral', '2025-2026', NULL, NULL),

  -- Homegrown Norminian 3: Marielle L. Villanueva (Elementary -> Junior High -> Senior High)
  ('11111111-1111-4111-8111-000000000003', 'Elementary',  'E-2020-0054',   'General Elementary',                                     NULL,               'Grade 6',  '2019-2020', NULL, NULL),
  ('11111111-1111-4111-8111-000000000003', 'Junior High', 'JHS-2024-0162', 'Basic Education Curriculum',                             'Grade 10 - Blue',  'Grade 10', '2023-2024', NULL, NULL),
  ('11111111-1111-4111-8111-000000000003', 'Senior High', 'SHS-2026-0044', 'ABM',                                                    'ABM - A',          'Grade 12', '2025-2026', NULL, NULL),

  -- Graduating & In-Progress Records across tiers
  ('11111111-1111-4111-8111-000000000004', 'College',     'COL-2026-0192', 'BS Business Administration - Major in Financial Management', NULL,           '4th Year', '2025-2026', NULL, NULL),
  ('11111111-1111-4111-8111-000000000005', 'Junior High', 'JHS-2026-0091', 'Basic Education Curriculum',                             'Grade 10 - Beige', 'Grade 10', '2025-2026', NULL, NULL),
  ('11111111-1111-4111-8111-000000000006', 'Elementary',  'E-2026-0077',   'General Elementary',                                     NULL,               'Grade 6',  '2025-2026', NULL, NULL),
  ('11111111-1111-4111-8111-000000000007', 'Kinder',      'K-2026-0018',   'Early Childhood',                                        NULL,               'Kinder',   '2025-2026', NULL, NULL),
  ('11111111-1111-4111-8111-000000000008', 'Senior High', 'SHS-2026-0115', 'ASSH',                                                   'ASSH - A',         'Grade 11', NULL,        NULL, NULL),
  ('11111111-1111-4111-8111-000000000009', 'College',     'COL-2026-0411', 'BS Criminology',                                         NULL,               '2nd Year', NULL,        NULL, NULL),
  ('11111111-1111-4111-8111-000000000010', 'Junior High', 'JHS-2026-0210', 'Basic Education Curriculum',                             'Grade 8 - Yellow', 'Grade 8',  NULL,        NULL, NULL)
ON CONFLICT (department, department_student_id) DO NOTHING;

INSERT INTO public.yearbooks (school_year, title, theme, scope, status, pages, editor_in_chief)
VALUES
  ('2025-2026', 'Luminary 2026: 80 Years of Domus Excellentia', 'Eight decades of NORMI stewardship', 'All Graduating Tiers', 'For Printing', 320, 'Clarisse M. Dalisay'),
  ('2024-2025', 'Veritas 2025: Steadfast Horizons', 'Resilience across Northern Mindanao', 'College & Senior High', 'Published', 284, 'Rafael T. Alcantara'),
  ('2023-2024', 'Aurora 2024: Voices of Integrity', 'Community, scholarship, and service', 'All Graduating Tiers', 'Published', 268, 'Angela B. Mercado'),
  ('2026-2027', 'Centurion Folio 2027 (Pre-Production)', 'Archival groundwork & portrait indexing', 'All Graduating Tiers', 'Drafting', 120, 'Marielle L. Villanueva')
ON CONFLICT DO NOTHING;

INSERT INTO public.school_papers (volume_issue, school_year, title, headline, category, pages, release_date, managing_editor, status)
VALUES
  ('Vol. 42, No. 3', '2025-2026', 'The Norminian — Octogenarian Edition', 'NORMI Marks 80th Founding Milestone with New Archival Press Wing', 'Campus Newspaper', 16, '2026-03-14', 'Marielle L. Villanueva', 'Published'),
  ('Vol. 19, No. 1', '2025-2026', 'Agusan Ink: Literary Anthology', 'Selected Verse & Essays from the Agusan Valley', 'Literary Folio', 64, '2026-04-02', 'Beatrice A. Magno', 'Copyediting'),
  ('Vol. 42, No. 2', '2025-2026', 'The Norminian — Midterm Chronicle', 'Board Exam Topnotchers & Institutional Research Grants', 'Campus Newspaper', 12, '2025-11-21', 'Marielle L. Villanueva', 'Published'),
  ('Vol. 8, No. 1',  '2025-2026', 'Domus Excellentia Magazine', 'Alumni Portraits: Five Generations of NORMI Educators', 'Official Magazine', 48, NULL, 'Rafael T. Alcantara', 'Layouting'),
  ('Vol. 42, No. 4', '2025-2026', 'Commencement Supplement 2026', 'Complete Roster of Honors & Graduating Candidates', 'Special Supplement', 24, NULL, 'Clarisse M. Dalisay', 'Layouting')
ON CONFLICT (volume_issue, category) DO NOTHING;

INSERT INTO public.editorial_board (full_name, staff_id, email, role, division, term_sy, status, can_import_csv, can_upload_photos, can_publish_editions, is_admin)
VALUES
  ('Prof. Elena G. Valmores', 'NP-FAC-001', 'evalmores@normi.edu.ph', 'Publication Adviser', 'Faculty Oversight', '2025-2026', 'Active', true, true, true, true),
  ('Clarisse M. Dalisay', 'NP-EXEC-014', 'cdalisay@normi.edu.ph', 'Editor-in-Chief', 'Executive Board', '2025-2026', 'Active', true, true, true, false),
  ('Rafael T. Alcantara', 'NP-EXEC-019', 'ralcantara@normi.edu.ph', 'Associate Editor', 'Executive Board', '2025-2026', 'Active', true, true, true, false),
  ('Marielle L. Villanueva', 'NP-EXEC-022', 'mvillanueva@normi.edu.ph', 'Managing Editor', 'Executive Board', '2025-2026', 'Active', true, false, true, false),
  ('Jerome P. Sarmiento', 'NP-PHT-008', 'jsarmiento@normi.edu.ph', 'Head Photojournalist', 'Photojournalism & Archive', '2025-2026', 'Active', false, true, false, false),
  ('Paolo D. Navarro', 'NP-LAY-011', 'pnavarro@normi.edu.ph', 'Senior Layout Artist', 'Layout & Production', '2025-2026', 'Suspended', false, false, false, false)
ON CONFLICT (staff_id) DO NOTHING;

INSERT INTO public.editorial_audit_logs (actor_name, action, action_type)
VALUES
  ('Prof. Elena G. Valmores', 'Initialized SY 2025-2026 six-tier graduating portrait roster policy.', 'RBAC'),
  ('Clarisse M. Dalisay', 'Updated Yearbook "Luminary 2026" production status to For Printing.', 'Yearbook'),
  ('Marielle L. Villanueva', 'Published The Norminian Vol. 42, No. 3 (Octogenarian Edition).', 'School Paper');
