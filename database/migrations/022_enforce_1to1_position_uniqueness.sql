-- ============================================================================
-- Migration 022: Enforce Bidirectional 1:1 Uniqueness on Position Assignment
-- ============================================================================

CREATE UNIQUE INDEX IF NOT EXISTS uq_editorial_board_publication_role_id
  ON public.editorial_board (publication_role_id)
  WHERE publication_role_id IS NOT NULL;
