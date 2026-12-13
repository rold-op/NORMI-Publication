-- ============================================================================
-- Migration 023: Ensure ALL Newly Registered (and Re-Registered) Users
--                Always Trigger Mandatory Post-Login Role Onboarding
-- ============================================================================

-- 1. Update signup trigger so orphaned editorial_board rows (from deleted & re-registered accounts)
--    always reset publication_role_id = NULL and has_completed_onboarding = false (for non-admins).
CREATE OR REPLACE FUNCTION private.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  has_any_linked_admin BOOLEAN;
  resolved_name TEXT;
  resolved_staff_id TEXT;
  resolved_division public.editorial_division;
  resolved_role VARCHAR(100);
BEGIN
  IF NEW.email IS NULL THEN
    RETURN NEW;
  END IF;

  resolved_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(trim(NEW.raw_user_meta_data ->> 'name'), ''),
    split_part(NEW.email, '@', 1)
  );

  -- Re-link an orphaned editorial_board row (e.g., deleted & re-registered email)
  -- Always require fresh position onboarding for non-admins
  UPDATE public.editorial_board
  SET auth_user_id = NEW.id,
      full_name = COALESCE(NULLIF(trim(resolved_name), ''), full_name),
      status = 'Active'::public.board_account_status,
      publication_role_id = CASE WHEN is_admin = true THEN publication_role_id ELSE NULL END,
      has_completed_onboarding = CASE WHEN is_admin = true THEN true ELSE false END,
      updated_at = NOW()
  WHERE lower(email) = lower(NEW.email)
    AND auth_user_id IS NULL;

  IF FOUND THEN
    RETURN NEW;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.editorial_board
    WHERE auth_user_id IS NOT NULL
      AND is_admin = true
      AND status = 'Active'::public.board_account_status
  ) INTO has_any_linked_admin;

  IF NOT has_any_linked_admin THEN
    resolved_staff_id := 'NP-ADMIN-' || upper(substr(replace(NEW.id::text, '-', ''), 1, 6));
    resolved_role := 'Publication Adviser';
    resolved_division := 'Faculty Oversight'::public.editorial_division;
  ELSE
    resolved_staff_id := 'NP-STAFF-' || upper(substr(replace(NEW.id::text, '-', ''), 1, 6));
    resolved_role := 'Editorial Staff';
    resolved_division := 'Executive Board'::public.editorial_division;
  END IF;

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
    is_admin,
    has_completed_onboarding
  )
  VALUES (
    NEW.id,
    resolved_name,
    resolved_staff_id,
    NEW.email,
    resolved_role,
    resolved_division,
    '2025-2026',
    'Active'::public.board_account_status,
    true,
    true,
    true,
    NOT has_any_linked_admin,
    NOT has_any_linked_admin
  )
  ON CONFLICT DO NOTHING;

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    RETURN NEW;
END;
$function$;

-- 2. Reconcile any non-admin editorial_board row whose auth_user_id does not actually hold
--    an active claim in public.publication_roles (fixes stale re-registered accounts immediately).
UPDATE public.editorial_board eb
SET has_completed_onboarding = false,
    publication_role_id = NULL,
    updated_at = NOW()
WHERE eb.is_admin = false
  AND (
    eb.auth_user_id IS NULL
    OR NOT EXISTS (
      SELECT 1
      FROM public.publication_roles pr
      WHERE pr.assigned_user_id = eb.auth_user_id
    )
  );

-- 3. Clear stale assigned_at timestamps on unclaimed publication_roles
UPDATE public.publication_roles
SET assigned_at = NULL
WHERE assigned_user_id IS NULL
  AND assigned_at IS NOT NULL;
