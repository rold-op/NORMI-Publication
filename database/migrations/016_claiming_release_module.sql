-- Yearbook & School Papers Claiming / Release Module
-- Adds RFID UID and claiming status flags to students & student_academic_records,
-- and creates public.claiming_logs with RLS policies for active editorial board staff.

ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS rfid_uid VARCHAR(64) NULL,
  ADD COLUMN IF NOT EXISTS yearbook_claimed BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS school_papers_claimed BOOLEAN NOT NULL DEFAULT false;

CREATE UNIQUE INDEX IF NOT EXISTS idx_students_rfid_uid_unique
  ON public.students (rfid_uid)
  WHERE rfid_uid IS NOT NULL AND trim(rfid_uid) <> '';

ALTER TABLE public.student_academic_records
  ADD COLUMN IF NOT EXISTS yearbook_claimed BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS yearbook_claimed_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS school_papers_claimed BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS school_papers_claimed_at TIMESTAMPTZ NULL;

CREATE TABLE IF NOT EXISTS public.claiming_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  record_id UUID NULL REFERENCES public.student_academic_records(id) ON DELETE SET NULL,
  institutional_student_id VARCHAR(50) NOT NULL,
  student_full_name VARCHAR(255) NOT NULL,
  department VARCHAR(60) NOT NULL,
  course_or_strand VARCHAR(180) NULL,
  school_year VARCHAR(30) NULL,
  item_type VARCHAR(20) NOT NULL CHECK (item_type IN ('yearbook', 'school_papers', 'both')),
  verification_method VARCHAR(20) NOT NULL CHECK (verification_method IN ('rfid_tap', 'manual_search')),
  approved_by_staff_id UUID NULL REFERENCES public.editorial_board(id) ON DELETE SET NULL,
  approved_by_name VARCHAR(150) NOT NULL,
  remarks TEXT NULL,
  claimed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_claiming_logs_claimed_at
  ON public.claiming_logs (claimed_at DESC);

CREATE INDEX IF NOT EXISTS idx_claiming_logs_student_id
  ON public.claiming_logs (student_id);

CREATE INDEX IF NOT EXISTS idx_claiming_logs_filters
  ON public.claiming_logs (item_type, department, school_year);

ALTER TABLE public.claiming_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Active board reads claiming logs" ON public.claiming_logs;
CREATE POLICY "Active board reads claiming logs"
  ON public.claiming_logs
  FOR SELECT
  TO authenticated
  USING (private.is_active_board_member());

DROP POLICY IF EXISTS "Active board inserts claiming logs" ON public.claiming_logs;
CREATE POLICY "Active board inserts claiming logs"
  ON public.claiming_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (private.is_active_board_member());
