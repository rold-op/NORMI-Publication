-- ============================================================================
-- 003_create_editorial_board_rbac.sql
-- Editorial Board Masthead & 4-Tier RBAC Helper Functions
-- ============================================================================

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'editorial_division') THEN
    CREATE TYPE public.editorial_division AS ENUM (
      'Faculty Oversight',
      'Executive Board',
      'Photojournalism & Archive',
      'Layout & Production'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'board_account_status') THEN
    CREATE TYPE public.board_account_status AS ENUM (
      'Active',
      'Suspended'
    );
  END IF;
END $$;

-- Table 6: editorial_board
CREATE TABLE IF NOT EXISTS public.editorial_board (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  full_name VARCHAR(150) NOT NULL,
  staff_id VARCHAR(50) NOT NULL UNIQUE,
  email VARCHAR(200) NOT NULL UNIQUE,
  role VARCHAR(100) NOT NULL,
  division public.editorial_division NOT NULL,
  term_sy VARCHAR(20) NOT NULL,
  status public.board_account_status NOT NULL DEFAULT 'Active',
  can_import_csv BOOLEAN NOT NULL DEFAULT false,
  can_upload_photos BOOLEAN NOT NULL DEFAULT false,
  can_publish_editions BOOLEAN NOT NULL DEFAULT false,
  is_admin BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_editorial_board_updated_at ON public.editorial_board;
CREATE TRIGGER trg_editorial_board_updated_at
  BEFORE UPDATE ON public.editorial_board
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Link editorial_audit_logs.actor_id to editorial_board
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.table_constraints
    WHERE constraint_name = 'fk_audit_actor_board'
      AND table_name = 'editorial_audit_logs'
  ) THEN
    ALTER TABLE public.editorial_audit_logs
      ADD CONSTRAINT fk_audit_actor_board
      FOREIGN KEY (actor_id) REFERENCES public.editorial_board(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_editorial_audit_logs_actor_id
  ON public.editorial_audit_logs (actor_id);

-- RBAC Helper Functions
CREATE OR REPLACE FUNCTION public.is_active_board_member()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.editorial_board
    WHERE auth_user_id = (SELECT auth.uid())
      AND status = 'Active'
  );
$$;

CREATE OR REPLACE FUNCTION public.has_board_permission(permission_name TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.editorial_board
    WHERE auth_user_id = (SELECT auth.uid())
      AND status = 'Active'
      AND (
        is_admin = true
        OR (permission_name = 'can_import_csv'       AND can_import_csv = true)
        OR (permission_name = 'can_upload_photos'    AND can_upload_photos = true)
        OR (permission_name = 'can_publish_editions' AND can_publish_editions = true)
      )
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_active_board_member() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_active_board_member() TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.has_board_permission(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_board_permission(TEXT) TO authenticated, service_role;
