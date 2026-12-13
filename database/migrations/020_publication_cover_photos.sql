-- ============================================================================
-- Migration 020: Cover Photo Support for Yearbooks and School Papers
-- ============================================================================

ALTER TABLE public.yearbooks
  ADD COLUMN IF NOT EXISTS cover_photo_url TEXT;

ALTER TABLE public.school_papers
  ADD COLUMN IF NOT EXISTS cover_photo_url TEXT;
