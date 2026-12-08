-- Fix staff_id collision in private.handle_new_auth_user() when an unlinked
-- editorial_board row already occupies 'NP-ADMIN-001', and backfill any
-- authenticated users (such as superadmin@gmail.com) missing from editorial_board.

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

  -- Link to an existing pre-provisioned board row by email if one exists
  UPDATE public.editorial_board
  SET auth_user_id = NEW.id,
      status = 'Active'::public.board_account_status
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

  resolved_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(trim(NEW.raw_user_meta_data ->> 'name'), ''),
    split_part(NEW.email, '@', 1)
  );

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
    is_admin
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
    NOT has_any_linked_admin
  )
  ON CONFLICT DO NOTHING;

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    RETURN NEW;
END;
$function$;

GRANT USAGE ON SCHEMA private TO supabase_auth_admin;
GRANT EXECUTE ON FUNCTION private.handle_new_auth_user() TO supabase_auth_admin;

-- Backfill any existing auth.users not yet linked in public.editorial_board
DO $$
DECLARE
  u RECORD;
  has_any_linked_admin BOOLEAN;
  resolved_name TEXT;
  resolved_staff_id TEXT;
  resolved_division public.editorial_division;
  resolved_role VARCHAR(100);
BEGIN
  FOR u IN
    SELECT au.id, au.email, au.raw_user_meta_data
    FROM auth.users au
    WHERE au.email IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM public.editorial_board eb WHERE eb.auth_user_id = au.id
      )
    ORDER BY au.created_at ASC
  LOOP
    -- First try linking an existing unlinked row with matching email
    UPDATE public.editorial_board
    SET auth_user_id = u.id,
        status = 'Active'::public.board_account_status
    WHERE lower(email) = lower(u.email)
      AND auth_user_id IS NULL;

    IF FOUND THEN
      CONTINUE;
    END IF;

    SELECT EXISTS (
      SELECT 1
      FROM public.editorial_board
      WHERE auth_user_id IS NOT NULL
        AND is_admin = true
        AND status = 'Active'::public.board_account_status
    ) INTO has_any_linked_admin;

    resolved_name := COALESCE(
      NULLIF(trim(u.raw_user_meta_data ->> 'full_name'), ''),
      NULLIF(trim(u.raw_user_meta_data ->> 'name'), ''),
      split_part(u.email, '@', 1)
    );

    IF NOT has_any_linked_admin THEN
      resolved_staff_id := 'NP-ADMIN-' || upper(substr(replace(u.id::text, '-', ''), 1, 6));
      resolved_role := 'Publication Adviser';
      resolved_division := 'Faculty Oversight'::public.editorial_division;
    ELSE
      resolved_staff_id := 'NP-STAFF-' || upper(substr(replace(u.id::text, '-', ''), 1, 6));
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
      is_admin
    )
    VALUES (
      u.id,
      resolved_name,
      resolved_staff_id,
      u.email,
      resolved_role,
      resolved_division,
      '2025-2026',
      'Active'::public.board_account_status,
      true,
      true,
      true,
      NOT has_any_linked_admin
    )
    ON CONFLICT DO NOTHING;
  END LOOP;
END $$;
