# Database Setup Guide (Supabase PostgreSQL)

**Project:** Norminian Publication Office Management & Graduation Archive System  
**Institution:** Northern Mindanao Colleges, Inc. (NORMI) — Est. 1946 (*Domus Excellentia*)

## 1. Run Migrations in Order
Open your Supabase project's **SQL Editor** and execute the migration scripts sequentially:

1. `migrations/001_students_and_academic_records.sql` — Creates `academic_department` enum, `students`, `student_academic_records`, unique `(department, department_student_id)` constraint, and the 6-tier `enforce_graduating_photo_rule` CHECK constraint.
2. `migrations/002_yearbooks_and_school_papers.sql` — Creates `yearbooks`, `school_papers`, and `editorial_audit_logs`.
3. `migrations/003_editorial_board_rbac.sql` — Creates `editorial_board` and the `is_active_board_member()` / `has_board_permission()` security helper functions.
4. `migrations/004_storage_bucket_and_rls.sql` — Enables Row-Level Security across all tables, configures the 4-tier RBAC policies, and creates the private `graduation-photos` storage bucket (`image/jpeg`, 1 MB limit).
5. `migrations/005_academic_catalog_hierarchy.sql` — Adds `gender` and `section` columns plus the alphabetically indexed `academic_catalog` table (`Department -> Year Level -> Strand/Course -> Section`) with RLS policies.
6. `migrations/006_harden_rls_and_private_rbac_helpers.sql` — Moves `SECURITY DEFINER` RBAC helpers into the non-exposed `private` schema and splits `FOR ALL` policies into `INSERT`/`UPDATE`/`DELETE`.
7. `migrations/007_auto_link_editorial_board_auth_trigger.sql` — Automatically links newly created `auth.users` accounts to matching `editorial_board` profiles (and bootstraps the first Auth user as Publication Admin).

## 2. Idempotent Academic Structure & Sample Seed Data
1. Run `seeds/seed_academic_structure.sql` to idempotently populate the standardized A–Z Junior High sections (`Grade 7`–`Grade 10`), Senior High Grade 11 & Grade 12 strands/sections, and College & Graduate degree programs (`ON CONFLICT DO NOTHING`).
2. Optionally run `seeds/seed_normi_archive.sql` in the SQL Editor to populate sample multi-level **Homegrown Norminians**, Yearbooks, School Papers, Editorial Board masthead members, and Audit Logs.

## 3. Link Supabase Auth Users to Editorial Board
Create staff accounts in **Authentication → Users**, then set `editorial_board.auth_user_id` to each staff member's Supabase Auth UUID so RLS policies recognize their active RBAC tier.
