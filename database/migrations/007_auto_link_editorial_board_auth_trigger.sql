-- ============================================================================
-- 007_auto_link_editorial_board_auth_trigger.sql
-- Automatically links newly created Supabase Auth users to matching
-- editorial_board rows by email (and bootstraps the very first Auth user as Admin)
-- ============================================================================

CREATE OR REPLACE FUNCTION private.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  has_any_linked_member BOOLEAN;
BEGIN
  IF NEW.email IS NULL THEN
    RETURN NEW;
  END IF;

  -- 1. Link if an unlinked Editorial Board profile with this email already exists
  UPDATE public.editorial_board
  SET auth_user_id = NEW.id
  WHERE lower(email) = lower(NEW.email)
    AND auth_user_id IS NULL;

  IF FOUND THEN
    RETURN NEW;
  END IF;

  -- 2. Bootstrap the very first Auth user in the project as Publication Admin
  SELECT EXISTS (
    SELECT 1 FROM public.editorial_board WHERE auth_user_id IS NOT NULL
  ) INTO has_any_linked_member;

  IF NOT has_any_linked_member THEN
    INSERT INTO public.editorial_board (
      auth_user_id,
      full_name,
      staff_id,
      email,
      role,
      division,
      term_sy,
      status,
      can_import_csv,
      can_upload_photos,
      can_publish_editions,
      is_admin
    )
    VALUES (
      NEW.id,
      split_part(NEW.email, '@', 1),
      'NP-ADMIN-001',
      NEW.email,
      'Publication Adviser',
      'Faculty Oversight',
      '2025-2026',
      'Active',
      true,
      true,
      true,
      true
    )
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION private.handle_new_auth_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_on_auth_user_created ON auth.users;
CREATE TRIGGER trg_on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION private.handle_new_auth_user();
