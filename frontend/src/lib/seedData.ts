import type {
  EditorialAuditLogDTO,
  EditorialBoardDTO,
} from '@api/contracts/editorialBoard.contract';
import type { SchoolPaperDTO } from '@api/contracts/schoolPapers.contract';
import type { StudentWithRecordsDTO } from '@api/contracts/students.contract';
import type { YearbookDTO } from '@api/contracts/yearbooks.contract';

export interface ArchiveStoreState {
  students: StudentWithRecordsDTO[];
  yearbooks: YearbookDTO[];
  schoolPapers: SchoolPaperDTO[];
  boardMembers: EditorialBoardDTO[];
  auditLogs: EditorialAuditLogDTO[];
}

export function buildInitialSeedState(): ArchiveStoreState {
  const now = new Date().toISOString();

  // Blank student directory — user inputs all student records manually or via CSV
  const students: StudentWithRecordsDTO[] = [];

  // Single review entry for Yearbooks
  const yearbooks: YearbookDTO[] = [
    {
      id: 'yb-2026',
      school_year: '2025-2026',
      title: 'Luminary 2026',
      theme: 'Northern Mindanao Colleges, Inc. Annual Yearbook',
      scope: 'All Graduating Tiers',
      status: 'Drafting',
      pages: 200,
      editor_in_chief: 'Prof. Elena G. Valmores',
      created_at: now,
    },
  ];

  // Single review entry for School Papers
  const schoolPapers: SchoolPaperDTO[] = [
    {
      id: 'sp-001',
      volume_issue: 'Vol. 1, No. 1',
      school_year: '2025-2026',
      title: 'The Norminian',
      headline: 'Official Campus Publication Issue',
      category: 'Campus Newspaper',
      pages: 16,
      release_date: null,
      managing_editor: 'Prof. Elena G. Valmores',
      status: 'Layouting',
      created_at: now,
    },
  ];

  // Single registered administrator account
  const boardMembers: EditorialBoardDTO[] = [
    {
      id: 'eb-001',
      full_name: 'Prof. Elena G. Valmores',
      staff_id: 'NP-FAC-001',
      email: 'evalmores@normi.edu.ph',
      role: 'Publication Adviser',
      division: 'Faculty Oversight',
      term_sy: '2025-2026',
      status: 'Active',
      can_import_csv: true,
      can_upload_photos: true,
      can_publish_editions: true,
      is_admin: true,
    },
  ];

  // Single initial activity log entry
  const auditLogs: EditorialAuditLogDTO[] = [
    {
      id: 'log-001',
      actor_name: 'Prof. Elena G. Valmores',
      action: 'Publication Management System initialized and ready for data entry.',
      action_type: 'RBAC',
      created_at: now,
    },
  ];

  return {
    students,
    yearbooks,
    schoolPapers,
    boardMembers,
    auditLogs,
  };
}
