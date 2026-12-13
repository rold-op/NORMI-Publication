export type EditorialDivision =
  | 'Faculty Oversight'
  | 'Executive Board'
  | 'Photojournalism & Archive'
  | 'Layout & Production';

export type BoardAccountStatus = 'Active' | 'Suspended';

export type EditorialRoleName =
  | 'Publication Adviser'
  | 'Editor-in-Chief'
  | 'Associate Editor'
  | 'Managing Editor'
  | 'Head Photojournalist'
  | 'Senior Layout Artist';

export const EDITORIAL_DIVISIONS: readonly EditorialDivision[] = [
  'Faculty Oversight',
  'Executive Board',
  'Photojournalism & Archive',
  'Layout & Production',
] as const;

export const BOARD_ACCOUNT_STATUSES: readonly BoardAccountStatus[] = [
  'Active',
  'Suspended',
] as const;

export interface RolePreset {
  role: EditorialRoleName;
  division: EditorialDivision;
  can_import_csv: boolean;
  can_upload_photos: boolean;
  can_publish_editions: boolean;
  is_admin: boolean;
}

export const EDITORIAL_ROLE_PRESETS: Record<EditorialRoleName, RolePreset> = {
  'Publication Adviser': {
    role: 'Publication Adviser',
    division: 'Faculty Oversight',
    can_import_csv: true,
    can_upload_photos: true,
    can_publish_editions: true,
    is_admin: true,
  },
  'Editor-in-Chief': {
    role: 'Editor-in-Chief',
    division: 'Executive Board',
    can_import_csv: true,
    can_upload_photos: true,
    can_publish_editions: true,
    is_admin: false,
  },
  'Associate Editor': {
    role: 'Associate Editor',
    division: 'Executive Board',
    can_import_csv: true,
    can_upload_photos: true,
    can_publish_editions: true,
    is_admin: false,
  },
  'Managing Editor': {
    role: 'Managing Editor',
    division: 'Executive Board',
    can_import_csv: true,
    can_upload_photos: false,
    can_publish_editions: true,
    is_admin: false,
  },
  'Head Photojournalist': {
    role: 'Head Photojournalist',
    division: 'Photojournalism & Archive',
    can_import_csv: false,
    can_upload_photos: true,
    can_publish_editions: false,
    is_admin: false,
  },
  'Senior Layout Artist': {
    role: 'Senior Layout Artist',
    division: 'Layout & Production',
    can_import_csv: false,
    can_upload_photos: false,
    can_publish_editions: false,
    is_admin: false,
  },
};

export interface EditorialBoardDTO {
  id: string;
  auth_user_id?: string | null;
  full_name: string;
  staff_id: string;
  email: string;
  role: string;
  division: EditorialDivision;
  term_sy: string;
  status: BoardAccountStatus;
  can_import_csv: boolean;
  can_upload_photos: boolean;
  can_publish_editions: boolean;
  is_admin: boolean;
  has_completed_onboarding?: boolean;
  publication_role_id?: string | null;
  avatar_url?: string | null;
  auth_provider?: 'google' | 'email';
  created_at?: string;
  updated_at?: string;
}

export interface PublicationRoleDTO {
  id: string;
  role_name: string;
  display_order: number;
  assigned_user_id: string | null;
  assigned_at: string | null;
}

export interface CreateBoardMemberPayload {
  full_name: string;
  staff_id: string;
  email: string;
  role: string;
  division: EditorialDivision;
  term_sy: string;
  status: BoardAccountStatus;
  can_import_csv: boolean;
  can_upload_photos: boolean;
  can_publish_editions: boolean;
  is_admin: boolean;
}

export type UpdateBoardMemberPayload = Partial<CreateBoardMemberPayload>;

export interface EditorialAuditLogDTO {
  id: string;
  actor_id?: string | null;
  actor_name: string;
  action: string;
  action_type: 'CSV Import' | 'Portrait' | 'Student Record' | 'Yearbook' | 'School Paper' | 'RBAC';
  created_at: string;
}
