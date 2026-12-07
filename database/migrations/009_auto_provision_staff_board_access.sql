-- ============================================================================
-- 009_auto_provision_staff_board_access.sql
-- Ensures every authenticated user (Email or Google OAuth) is linked/provisioned
-- as an Active member in public.editorial_board so RLS returns live archive data.
-- ============================================================================

CREATE OR REPLACE FUNCTION private.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  has_any_linked_member BOOLEAN;
  resolved_name TEXT;
  resolved_staff_id TEXT;
BEGIN
  IF NEW.email IS NULL THEN
    RETURN NEW;
  END IF;

  -- 1. Link if an unlinked Editorial Board profile with this email already exists
  UPDATE public.editorial_board
  SET auth_user_id = NEW.id,
      status = 'Active'
  WHERE lower(email) = lower(NEW.email)
    AND auth_user_id IS NULL;

  IF FOUND THEN
    RETURN NEW;
  END IF;

  -- 2. Check if any auth-linked member already exists (first linked user becomes Admin)
  SELECT EXISTS (
    SELECT 1 FROM public.editorial_board WHERE auth_user_id IS NOT NULL
  ) INTO has_any_linked_member;

  resolved_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(trim(NEW.raw_user_meta_data ->> 'name'), ''),
    split_part(NEW.email, '@', 1)
  );

  resolved_staff_id := CASE
    WHEN NOT has_any_linked_member THEN 'NP-ADMIN-001'
    ELSE 'NP-STAFF-' || upper(substr(replace(NEW.id::text, '-', ''), 1, 6))
  END;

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
    resolved_name,
    resolved_staff_id,
    NEW.email,
    CASE WHEN NOT has_any_linked_member THEN 'Publication Adviser' ELSE 'Editorial Staff' END,
    CASE WHEN NOT has_any_linked_member THEN 'Faculty Oversight' ELSE 'Executive Board' END,
    '2025-2026',
    'Active',
    true,
    true,
    true,
    NOT has_any_linked_member
  )
  ON CONFLICT DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION private.handle_new_auth_user() FROM PUBLIC, anon, authenticated;

-- Also backfill any already-existing auth.users who aren't linked yet
UPDATE public.editorial_board eb
SET auth_user_id = u.id,
    status = 'Active'
FROM auth.users u
WHERE lower(eb.email) = lower(u.email)
  AND eb.auth_user_id IS NULL;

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
SELECT
  u.id,
  COALESCE(
    NULLIF(trim(u.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(trim(u.raw_user_meta_data ->> 'name'), ''),
    split_part(u.email, '@', 1)
  ),
  'NP-STAFF-' || upper(substr(replace(u.id::text, '-', ''), 1, 6)),
  u.email,
  'Publication Adviser',
  'Faculty Oversight',
  '2025-2026',
  'Active',
  true,
  true,
  true,
  true
FROM auth.users u
WHERE u.email IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.editorial_board eb WHERE eb.auth_user_id = u.id OR lower(eb.email) = lower(u.email)
  )
ON CONFLICT DO NOTHING;
