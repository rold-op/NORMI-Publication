export type PaperCategory =
  | 'Campus Newspaper'
  | 'Literary Folio'
  | 'Official Magazine'
  | 'Special Supplement';

export type PaperStatus = 'Layouting' | 'Copyediting' | 'Published';

export const PAPER_CATEGORIES: readonly PaperCategory[] = [
  'Campus Newspaper',
  'Literary Folio',
  'Official Magazine',
  'Special Supplement',
] as const;

export const PAPER_STATUSES: readonly PaperStatus[] = [
  'Published',
  'Copyediting',
  'Layouting',
] as const;

export interface SchoolPaperDTO {
  id: string;
  volume_issue: string;
  school_year: string;
  title: string;
  headline: string;
  category: PaperCategory;
  pages: number;
  release_date: string | null;
  managing_editor: string;
  status: PaperStatus;
  cover_photo_url?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface CreateSchoolPaperPayload {
  volume_issue: string;
  school_year: string;
  title: string;
  headline: string;
  category: PaperCategory;
  pages: number;
  release_date?: string | null;
  managing_editor: string;
  status: PaperStatus;
  cover_photo_url?: string | null;
}

export type UpdateSchoolPaperPayload = Partial<CreateSchoolPaperPayload>;
