-- ============================================================================
-- Migration 024: Profile Avatars Storage Bucket, OAuth Metadata & Atomic Onboarding
-- ============================================================================

-- 1. Add avatar_url and auth_provider columns to editorial_board
ALTER TABLE public.editorial_board
  ADD COLUMN IF NOT EXISTS avatar_url TEXT NULL,
  ADD COLUMN IF NOT EXISTS auth_provider VARCHAR(20) NOT NULL DEFAULT 'email';

-- 2. Create public 'avatars' Supabase Storage bucket (5MB max, JPG/PNG/WebP only)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'avatars',
  'avatars',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
  SET public = true,
      file_size_limit = 5242880,
      allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

-- Storage RLS policies for 'avatars' bucket
DROP POLICY IF EXISTS "avatars_public_read" ON storage.objects;
CREATE POLICY "avatars_public_read"
  ON storage.objects
  FOR SELECT
  USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "avatars_auth_insert_own" ON storage.objects;
CREATE POLICY "avatars_auth_insert_own"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "avatars_auth_update_own" ON storage.objects;
CREATE POLICY "avatars_auth_update_own"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "avatars_auth_delete_own" ON storage.objects;
CREATE POLICY "avatars_auth_delete_own"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- 3. Update signup trigger to capture auth_provider ('google' | 'email') & Google avatar_url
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
  resolved_provider VARCHAR(20);
  resolved_avatar TEXT;
BEGIN
  IF NEW.email IS NULL THEN
    RETURN NEW;
  END IF;

  resolved_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(trim(NEW.raw_user_meta_data ->> 'name'), ''),
    split_part(NEW.email, '@', 1)
  );

  resolved_provider := CASE
    WHEN lower(COALESCE(NEW.raw_app_meta_data ->> 'provider', 'email')) = 'google' THEN 'google'
    ELSE 'email'
  END;

  resolved_avatar := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'avatar_url'), ''),
    NULLIF(trim(NEW.raw_user_meta_data ->> 'picture'), '')
  );

  UPDATE public.editorial_board
  SET auth_user_id = NEW.id,
      full_name = COALESCE(NULLIF(trim(resolved_name), ''), full_name),
      auth_provider = resolved_provider,
      avatar_url = COALESCE(resolved_avatar, avatar_url),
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
    has_completed_onboarding,
    auth_provider,
    avatar_url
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
    NOT has_any_linked_admin,
    resolved_provider,
    resolved_avatar
  )
  ON CONFLICT DO NOTHING;

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    RETURN NEW;
END;
$function$;

-- 4. Upgrade atomic claim_publication_role RPC to also persist optional avatar_url
DROP FUNCTION IF EXISTS public.claim_publication_role(UUID);
CREATE OR REPLACE FUNCTION public.claim_publication_role(
  p_role_id UUID,
  p_avatar_url TEXT DEFAULT NULL
)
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

  SELECT pr.id INTO v_existing_role
  FROM public.publication_roles pr
  WHERE pr.assigned_user_id = v_uid
  LIMIT 1;

  IF v_existing_role IS NOT NULL THEN
    RAISE EXCEPTION 'USER_ALREADY_ASSIGNED_ROLE';
  END IF;

  UPDATE public.publication_roles pr
  SET assigned_user_id = v_uid,
      assigned_at = NOW()
  WHERE pr.id = p_role_id
    AND pr.assigned_user_id IS NULL
  RETURNING * INTO v_claimed;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ROLE_ALREADY_TAKEN';
  END IF;

  UPDATE public.editorial_board eb
  SET role = v_claimed.role_name,
      publication_role_id = v_claimed.id,
      avatar_url = COALESCE(NULLIF(trim(p_avatar_url), ''), eb.avatar_url),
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

REVOKE ALL ON FUNCTION public.claim_publication_role(UUID, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.claim_publication_role(UUID, TEXT) FROM anon;
GRANT EXECUTE ON FUNCTION public.claim_publication_role(UUID, TEXT) TO authenticated;
