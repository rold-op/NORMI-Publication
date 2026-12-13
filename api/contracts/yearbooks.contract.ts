export type YearbookStatus =
  | 'Drafting'
  | 'Layout Review'
  | 'For Printing'
  | 'Published';

export const YEARBOOK_STATUSES: readonly YearbookStatus[] = [
  'Drafting',
  'Layout Review',
  'For Printing',
  'Published',
] as const;

export const YEARBOOK_SCOPES: readonly string[] = [
  'All Graduating Tiers',
  'College & Senior High',
  'Basic Education (K-10)',
  'Masteral & College',
] as const;

export interface YearbookDTO {
  id: string;
  school_year: string;
  title: string;
  theme?: string | null;
  scope: string;
  status: YearbookStatus;
  pages: number;
  editor_in_chief: string;
  cover_photo_url?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface CreateYearbookPayload {
  school_year: string;
  title: string;
  theme?: string | null;
  scope: string;
  status: YearbookStatus;
  pages: number;
  editor_in_chief: string;
  cover_photo_url?: string | null;
}

export type UpdateYearbookPayload = Partial<CreateYearbookPayload>;
