-- ============================================================================
-- Migration 019: Security Hardening — Revoke Public Execution of SECURITY DEFINER
-- Resolves Supabase Security Advisor lints:
--   - anon_security_definer_function_executable
--   - authenticated_security_definer_function_executable
-- ============================================================================

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'handle_new_user'
      AND pg_get_function_identity_arguments(p.oid) = ''
  ) THEN
    REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;
    REVOKE ALL ON FUNCTION public.handle_new_user() FROM anon;
    REVOKE ALL ON FUNCTION public.handle_new_user() FROM authenticated;
  END IF;
END
$$;
