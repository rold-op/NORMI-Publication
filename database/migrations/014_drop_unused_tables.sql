-- Drop unused empty tables that are no longer queried by the application:
-- 1. academic_catalog (0 rows; academic structure is driven by shared contracts)
-- 2. sections         (0 rows; master sections are driven by shared contracts)
-- 3. user_profiles    (0 rows; replaced by public.editorial_board + auth.users)

DROP TABLE IF EXISTS public.academic_catalog CASCADE;
DROP TABLE IF EXISTS public.sections CASCADE;
DROP TABLE IF EXISTS public.user_profiles CASCADE;
