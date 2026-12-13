/**
 * Explicit Supabase column projections for every table.
 * Eliminates `.select('*')` so list & lookup queries only transfer required columns.
 */

export const STUDENT_COLUMNS =
  'id, first_name, middle_initial, last_name, gender, address, phone_number, rfid_uid, yearbook_claimed, school_papers_claimed, created_at, updated_at';

export const STUDENT_LIST_COLUMNS =
  'id, first_name, middle_initial, last_name, gender, rfid_uid, yearbook_claimed, school_papers_claimed';

export const ACADEMIC_RECORD_COLUMNS =
  'id, student_id, department, department_student_id, course_or_strand, section, year_level, school_year_graduated, photo_url, photo_size_kb, is_verified, verified_at, yearbook_claimed, yearbook_claimed_at, school_papers_claimed, school_papers_claimed_at, created_at, updated_at';

export const ACADEMIC_RECORD_LIST_COLUMNS =
  'id, student_id, department, department_student_id, course_or_strand, section, year_level, school_year_graduated, photo_url, photo_size_kb, is_verified, verified_at, yearbook_claimed, yearbook_claimed_at, school_papers_claimed, school_papers_claimed_at';

export const STUDENT_WITH_RECORDS_SELECT = `${STUDENT_COLUMNS}, records:student_academic_records(${ACADEMIC_RECORD_COLUMNS})`;

export const CLAIMING_LOG_COLUMNS =
  'id, student_id, record_id, institutional_student_id, student_full_name, department, course_or_strand, school_year, item_type, verification_method, approved_by_staff_id, approved_by_name, remarks, claimed_at';

export const YEARBOOK_COLUMNS =
  'id, school_year, title, theme, scope, status, pages, editor_in_chief, cover_photo_url, created_at, updated_at';

export const SCHOOL_PAPER_COLUMNS =
  'id, volume_issue, school_year, title, headline, category, pages, release_date, managing_editor, status, cover_photo_url, created_at, updated_at';

export const EDITORIAL_BOARD_COLUMNS =
  'id, auth_user_id, full_name, staff_id, email, role, division, term_sy, status, can_import_csv, can_upload_photos, can_publish_editions, is_admin, has_completed_onboarding, publication_role_id, avatar_url, auth_provider, created_at, updated_at';

export const PUBLICATION_ROLE_COLUMNS =
  'id, role_name, display_order, assigned_user_id, assigned_at';

export const AUDIT_LOG_COLUMNS =
  'id, actor_id, actor_name, action, action_type, created_at';
