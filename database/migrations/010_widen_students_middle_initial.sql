-- ============================================================================
-- 010_widen_students_middle_initial.sql
-- Widens students.middle_initial from VARCHAR(10) to VARCHAR(100) so full
-- middle names (e.g., "Cutamora", "Evangelista") save cleanly without error.
-- ============================================================================

ALTER TABLE public.students
  ALTER COLUMN middle_initial TYPE VARCHAR(100);
