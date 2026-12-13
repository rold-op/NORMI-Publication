-- ============================================================================
-- Migration 021: Post-Signup Exclusive Role Onboarding Flow
--   - Creates public.publication_roles with 13 official NORMI positions
--   - Enforces strict 1:1 user-to-role exclusivity via UNIQUE(assigned_user_id)
--   - Adds has_completed_onboarding & publication_role_id to editorial_board
--   - Provides atomic claim_publication_role(p_role_id UUID) RPC for race-safe claiming
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.publication_roles (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role_name        VARCHAR(100) UNIQUE NOT NULL,
  display_order    INT NOT NULL,
  assigned_user_id UUID UNIQUE NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  assigned_at      TIMESTAMPTZ NULL
);

CREATE INDEX IF NOT EXISTS idx_publication_roles_display_order
  ON public.publication_roles (display_order ASC);

-- Seed the 13 official NORMI Publication positions (excluding Consultant & Dean of Student Affairs)
INSERT INTO public.publication_roles (role_name, display_order)
VALUES
  ('Coordinator Publication', 1),
  ('Editor-in-Chief', 2),
  ('Managing Editor', 3),
  ('Associate Editor-in-Chief', 4),
  ('Circulation Manager', 5),
  ('Layout Director', 6),
  ('Cartooning Director', 7),
  ('Photojournalism Director', 8),
  ('News Writer', 9),
  ('Feature Writer', 10),
  ('Sports Writer', 11),
  ('Layout Artist', 12),
  ('Photojournalist', 13)
ON CONFLICT (role_name) DO UPDATE
  SET display_order = EXCLUDED.display_order;

-- Add onboarding columns to editorial_board (staff profile table)
ALTER TABLE public.editorial_board
  ADD COLUMN IF NOT EXISTS has_completed_onboarding BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS publication_role_id UUID NULL REFERENCES public.publication_roles(id) ON DELETE SET NULL;

-- Existing staff created prior to this migration remain onboarded so admins aren't locked out;
-- all newly signed-up accounts default to has_completed_onboarding = false.
UPDATE public.editorial_board
SET has_completed_onboarding = true
WHERE has_completed_onboarding = false;

-- RLS on publication_roles: authenticated staff can view role availability; mutations go through RPC/service role
ALTER TABLE public.publication_roles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "publication_roles_select_authenticated" ON public.publication_roles;
CREATE POLICY "publication_roles_select_authenticated"
  ON public.publication_roles
  FOR SELECT
  TO authenticated
  USING (true);

-- Atomic, race-condition-safe RPC to claim an exclusive role
CREATE OR REPLACE FUNCTION public.claim_publication_role(p_role_id UUID)
RETURNS TABLE (
  role_id UUID,
  role_name VARCHAR(100),
  display_order INT,
  assigned_user_id UUID,
  assigned_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_claimed public.publication_roles%ROWTYPE;
  v_existing_role UUID;
  v_actor_name TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  -- Prevent a single user from claiming a second role
  SELECT pr.id INTO v_existing_role
  FROM public.publication_roles pr
  WHERE pr.assigned_user_id = v_uid
  LIMIT 1;

  IF v_existing_role IS NOT NULL THEN
    RAISE EXCEPTION 'USER_ALREADY_ASSIGNED_ROLE';
  END IF;

  -- Atomic conditional assignment (protects against simultaneous race conditions)
  UPDATE public.publication_roles pr
  SET assigned_user_id = v_uid,
      assigned_at = NOW()
  WHERE pr.id = p_role_id
    AND pr.assigned_user_id IS NULL
  RETURNING * INTO v_claimed;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ROLE_ALREADY_TAKEN';
  END IF;

  -- Sync claimed role and onboarding completion flag on editorial_board
  UPDATE public.editorial_board eb
  SET role = v_claimed.role_name,
      publication_role_id = v_claimed.id,
      has_completed_onboarding = true,
      updated_at = NOW()
  WHERE eb.auth_user_id = v_uid
  RETURNING eb.full_name INTO v_actor_name;

  INSERT INTO public.editorial_audit_logs (actor_name, action, action_type)
  VALUES (
    COALESCE(v_actor_name, 'Editorial Staff'),
    'Claimed exclusive publication role: ' || v_claimed.role_name || '.',
    'RBAC'
  );

  RETURN QUERY
  SELECT
    v_claimed.id,
    v_claimed.role_name,
    v_claimed.display_order,
    v_claimed.assigned_user_id,
    v_claimed.assigned_at;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_publication_role(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.claim_publication_role(UUID) FROM anon;
GRANT EXECUTE ON FUNCTION public.claim_publication_role(UUID) TO authenticated;

-- Enable live Realtime updates so taken roles disable immediately in open modals
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'publication_roles'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.publication_roles;
  END IF;
END
$$;
