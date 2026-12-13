import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, LayoutGroup, MotionConfig, motion } from 'framer-motion';
import type { ClaimingLogDTO, CreateClaimPayload } from '@api/contracts/claiming.contract';
import type {
  CreateBoardMemberPayload,
  EditorialAuditLogDTO,
  EditorialBoardDTO,
} from '@api/contracts/editorialBoard.contract';
import type {
  CreateSchoolPaperPayload,
  SchoolPaperDTO,
} from '@api/contracts/schoolPapers.contract';
import {
  isGraduatingTier,
  isVerifiedAlumniArchiveRecord,
  type AcademicRecordDTO,
  type CsvExportOptions,
  type CsvPreviewRow,
  type StudentWithRecordsDTO,
} from '@api/contracts/students.contract';
import type { CreateYearbookPayload, YearbookDTO } from '@api/contracts/yearbooks.contract';
import { AlumniArchiveView } from './components/alumni/AlumniArchiveView';
import { AuthPage } from './components/auth/AuthPage';
import { LoginSuccessBurst } from './components/auth/LoginSuccessBurst';
import { ClaimingView } from './components/claiming/ClaimingView';
import { AppShell } from './components/common/AppShell';
import type { CoverPhotoSelection } from './components/common/CoverPhotoPicker';
import { ModuleSkeleton, SystemLoadingScreen } from './components/common/LoadingStates';
import type { ActiveModule } from './components/common/Sidebar';
import { ToastBanner, type ToastItem, type ToastVariant } from './components/common/ToastBanner';
import {
  EDITORIAL_EASE,
  NormiPortalEntry,
} from './components/motion/MotionPrimitives';
import { DashboardView } from './components/dashboard/DashboardView';
import { BoardMemberModal } from './components/editorial-board/BoardMemberModal';
import { EditorialBoardView } from './components/editorial-board/EditorialBoardView';
import { RoleOnboardingModal } from './components/onboarding/RoleOnboardingModal';
import { SchoolPaperModal } from './components/school-papers/SchoolPaperModal';
import { SchoolPapersView } from './components/school-papers/SchoolPapersView';
import { CsvExportModal } from './components/students/CsvExportModal';
import { CsvImportModal } from './components/students/CsvImportModal';
import { PortraitUploadModal } from './components/students/PortraitUploadModal';
import { ProgressionDrawer } from './components/students/ProgressionDrawer';
import { StudentInfoModal } from './components/students/StudentInfoModal';
import {
  StudentModal,
  type StudentModalMode,
  type StudentModalSubmitPayload,
} from './components/students/StudentModal';
import { StudentsView, type DirectoryFilters } from './components/students/StudentsView';
import { YearbookModal } from './components/yearbooks/YearbookModal';
import { YearbooksView } from './components/yearbooks/YearbooksView';
import type { CompressedPortraitOutput } from './hooks/useJpegCompressor';
import { useSupabaseAuth } from './hooks/useSupabaseAuth';
import {
  addAcademicLevelInDb,
  bindStudentRfidInDb,
  commitCsvRowsInDb,
  createClaimInDb,
  createStudentInDb,
  deleteBoardMemberInDb,
  fetchClaimingLogsInDb,
  fetchFullArchive,
  saveBoardMemberInDb,
  saveSchoolPaperInDb,
  saveYearbookInDb,
  toggleBoardMemberStatusInDb,
  updateStudentInDb,
  uploadPortraitInDb,
  uploadPublicationCoverInDb,
  verifyAcademicRecordInDb,
} from './lib/archiveApi';
import { buildInitialSeedState, type ArchiveStoreState } from './lib/seedData';
import { isSupabaseFrontendConfigured, supabaseClient } from './lib/supabaseClient';

const STORAGE_KEY = 'norminian_publication_archive_v4';
const LEGACY_STORAGE_KEYS = [
  'norminian_publication_archive_v1',
  'norminian_publication_archive_v2',
  'norminian_publication_archive_v3',
];
const LEGACY_SEED_STUDENT_IDS = new Set([
  'st-001',
  'st-002',
  'st-003',
  'st-004',
  'st-005',
  'st-006',
  'st-007',
  'st-008',
  'st-009',
  'st-010',
  'st-011',
  'st-012',
]);

const DEFAULT_FILTERS: DirectoryFilters = {
  search: '',
  department: 'ALL',
  yearLevel: 'ALL',
  section: 'ALL',
  strand: 'ALL',
  course: 'ALL',
  photoStatus: 'ALL',
  schoolYear: 'ALL',
};

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function loadInitialArchive(): ArchiveStoreState {
  if (isSupabaseFrontendConfigured) {
    return {
      students: [],
      yearbooks: [],
      schoolPapers: [],
      boardMembers: [],
      auditLogs: [],
    };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ArchiveStoreState;
      if (Array.isArray(parsed.students) && Array.isArray(parsed.yearbooks)) {
        return parsed;
      }
    }
  } catch {
    // Fall back to fresh archival seed
  }
  return buildInitialSeedState();
}

export function App() {
  const [archive, setArchive] = useState<ArchiveStoreState>(() => loadInitialArchive());
  const [activeModule, setActiveModule] = useState<ActiveModule>('dashboard');
  const [introPhase, setIntroPhase] = useState<'center' | 'docked'>('center');
  const introRunKey = 0;
  const [isHydrating, setIsHydrating] = useState(true);

  const [dashboardSyFilter, setDashboardSyFilter] = useState('ALL');
  const [directoryFilters, setDirectoryFilters] = useState<DirectoryFilters>(DEFAULT_FILTERS);

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [drawerStudentId, setDrawerStudentId] = useState<string | null>(null);

  const [studentModalMode, setStudentModalMode] = useState<StudentModalMode | null>(null);
  const [studentInfoTarget, setStudentInfoTarget] = useState<{
    student: StudentWithRecordsDTO;
    record: AcademicRecordDTO;
  } | null>(null);
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [portraitTarget, setPortraitTarget] = useState<{
    student: StudentWithRecordsDTO;
    record: AcademicRecordDTO;
  } | null>(null);

  const [yearbookModalState, setYearbookModalState] = useState<{
    open: boolean;
    editing: YearbookDTO | null;
  }>({ open: false, editing: null });

  const [paperModalState, setPaperModalState] = useState<{
    open: boolean;
    editing: SchoolPaperDTO | null;
  }>({ open: false, editing: null });

  const [boardModalState, setBoardModalState] = useState<{
    open: boolean;
    editing: EditorialBoardDTO | null;
  }>({ open: false, editing: null });

  const [csvExportModalOpen, setCsvExportModalOpen] = useState(false);
  const [loginSuccessBurstOpen, setLoginSuccessBurstOpen] = useState(false);
  const [onboardingModalOpen, setOnboardingModalOpen] = useState(false);
  const [claimingLogs, setClaimingLogs] = useState<ClaimingLogDTO[]>([]);

  const auth = useSupabaseAuth(archive.boardMembers);

  // Trigger mandatory, blocking post-login position onboarding whenever a newly registered
  // non-admin user has not completed onboarding OR does not yet hold an active claimed position.
  useEffect(() => {
    if (!auth.isConnected || !auth.user?.id) {
      setOnboardingModalOpen(false);
      return;
    }

    if (auth.activeMember) {
      const needsPositionOnboarding =
        !auth.activeMember.is_admin &&
        (auth.activeMember.has_completed_onboarding === false ||
          !auth.activeMember.publication_role_id);
      if (needsPositionOnboarding) {
        setOnboardingModalOpen(true);
      }
      return;
    }

    // Fast-path direct check on login (does not wait for the full archive load)
    if (!supabaseClient) return;
    let cancelled = false;
    void Promise.all([
      supabaseClient
        .from('editorial_board')
        .select('is_admin, has_completed_onboarding, publication_role_id')
        .eq('auth_user_id', auth.user.id)
        .maybeSingle(),
      supabaseClient
        .from('publication_roles')
        .select('id')
        .eq('assigned_user_id', auth.user.id)
        .maybeSingle(),
    ]).then(([memberRes, roleRes]) => {
      if (cancelled) return;
      const member = memberRes.data;
      const hasClaimedRole = Boolean(roleRes.data?.id);
      if (
        !member ||
        (!member.is_admin &&
          (member.has_completed_onboarding === false ||
            !member.publication_role_id ||
            !hasClaimedRole))
      ) {
        setOnboardingModalOpen(true);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [auth.isConnected, auth.user?.id, auth.activeMember]);
  const isSuperAdmin = Boolean(
    auth.activeMember?.is_admin === true ||
      auth.userEmail?.trim().toLowerCase() === 'superadmin@gmail.com'
  );

  // Guard Governance / Editorial Board strictly to Super Admin
  useEffect(() => {
    if (activeModule === 'editorial-board' && !isSuperAdmin) {
      setActiveModule('dashboard');
    }
  }, [activeModule, isSuperAdmin]);

  const actorName = auth.userFullName ?? auth.activeMember?.full_name ?? auth.userEmail ?? 'Prof. Elena G. Valmores';
  const actorRole = auth.activeMember?.role ?? 'Publication Adviser';
  const actorInitials = actorName
    .replace(/^(Prof\.|Dr\.|Mr\.|Ms\.)\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  useEffect(() => {
    try {
      for (const oldKey of LEGACY_STORAGE_KEYS) {
        localStorage.removeItem(oldKey);
      }
      if (isSupabaseFrontendConfigured) {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore storage cleanup errors
    }

    if (!isSupabaseFrontendConfigured) {
      setArchive((prev) => {
        const hasLegacySeeds = prev.students.some((st) => LEGACY_SEED_STUDENT_IDS.has(st.id));
        if (!hasLegacySeeds) return prev;
        return buildInitialSeedState();
      });
    }
  }, []);

  useEffect(() => {
    if (isSupabaseFrontendConfigured) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(archive));
    } catch {
      // Ignore storage quota overflow in browser demo storage
    }
  }, [archive]);

  // Phase 0 Choreography: 2.0s Center Seal Hold -> Dock & Diagonal Wipe -> 280ms Skeleton Hydration
  useEffect(() => {
    setIntroPhase('center');
    setIsHydrating(true);

    const dockTimer = window.setTimeout(() => {
      setIntroPhase('docked');
    }, 2000);

    const hydrateTimer = window.setTimeout(() => {
      setIsHydrating(false);
    }, 2430);

    return () => {
      window.clearTimeout(dockTimer);
      window.clearTimeout(hydrateTimer);
    };
  }, [introRunKey]);

  const triggerHydrationPulse = useCallback(() => {
    setIsHydrating(true);
    window.setTimeout(() => {
      setIsHydrating(false);
    }, 280);
  }, []);

  const handleSelectModule = useCallback(
    (mod: ActiveModule) => {
      if (mod === activeModule) return;
      setActiveModule(mod);
      triggerHydrationPulse();
    },
    [activeModule, triggerHydrationPulse]
  );

  const handleChangeDashboardSy = useCallback(
    (sy: string) => {
      setDashboardSyFilter(sy);
      triggerHydrationPulse();
    },
    [triggerHydrationPulse]
  );

  // Close topmost open modal or drawer when pressing Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      let closed = false;
      if (portraitTarget) {
        setPortraitTarget(null);
        closed = true;
      } else if (studentModalMode) {
        setStudentModalMode(null);
        closed = true;
      } else if (studentInfoTarget) {
        setStudentInfoTarget(null);
        closed = true;
      } else if (csvModalOpen) {
        setCsvModalOpen(false);
        closed = true;
      } else if (yearbookModalState.open) {
        setYearbookModalState({ open: false, editing: null });
        closed = true;
      } else if (paperModalState.open) {
        setPaperModalState({ open: false, editing: null });
        closed = true;
      } else if (boardModalState.open) {
        setBoardModalState({ open: false, editing: null });
        closed = true;
      } else if (drawerStudentId) {
        setDrawerStudentId(null);
        closed = true;
      }

      if (closed && document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    portraitTarget,
    studentModalMode,
    studentInfoTarget,
    csvModalOpen,
    yearbookModalState.open,
    paperModalState.open,
    boardModalState.open,
    drawerStudentId,
  ]);

  const addToast = useCallback((title: string, message: string, variant: ToastVariant = 'info') => {
    const id = makeId('toast');
    setToasts((prev) => [...prev, { id, title, message, variant }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  useEffect(() => {
    if (auth.googleConfirmationNotice) {
      addToast('Confirmation Email Sent', auth.googleConfirmationNotice, 'success');
      auth.dismissGoogleConfirmationNotice();
    }
  }, [auth.googleConfirmationNotice, auth.dismissGoogleConfirmationNotice, addToast]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshLiveArchive = useCallback(async () => {
    if (!auth.isConnected) return;
    try {
      const remote = await fetchFullArchive();
      setArchive(remote);
    } catch {
      // Silent background synchronization — never expose sync errors to frontend UI
    }
  }, [auth.isConnected]);

  useEffect(() => {
    if (auth.isConnected && auth.user?.id) {
      void refreshLiveArchive();
    }
  }, [auth.isConnected, auth.user?.id, refreshLiveArchive]);

  // Silent real-time sync for Editorial Board changes in Supabase
  useEffect(() => {
    if (!auth.isConnected || !supabaseClient) return;
    const channel = supabaseClient
      .channel('editorial-board-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'editorial_board' },
        () => {
          void refreshLiveArchive();
        }
      )
      .subscribe();

    return () => {
      void supabaseClient?.removeChannel(channel);
    };
  }, [auth.isConnected, refreshLiveArchive]);

  const appendAuditLog = useCallback(
    (
      prevLogs: EditorialAuditLogDTO[],
      action: string,
      actionType: EditorialAuditLogDTO['action_type']
    ): EditorialAuditLogDTO[] => [
      {
        id: makeId('log'),
        actor_name: actorName,
        action,
        action_type: actionType,
        created_at: new Date().toISOString(),
      },
      ...prevLogs,
    ],
    [actorName]
  );

  const availableSchoolYears = useMemo(() => {
    const standardYears = [
      '2010-2011',
      '2011-2012',
      '2012-2013',
      '2013-2014',
      '2014-2015',
      '2015-2016',
      '2016-2017',
      '2017-2018',
      '2018-2019',
      '2019-2020',
      '2020-2021',
      '2021-2022',
      '2022-2023',
      '2023-2024',
      '2024-2025',
      '2025-2026',
      '2026-2027',
    ];
    const years = new Set<string>(standardYears);
    for (const st of archive.students) {
      for (const rec of st.records) {
        if (rec.school_year_graduated) years.add(rec.school_year_graduated);
      }
    }
    for (const yb of archive.yearbooks) {
      if (yb.school_year) years.add(yb.school_year);
    }
    return Array.from(years).sort((a, b) => a.localeCompare(b));
  }, [archive.students, archive.yearbooks]);

  const storageStats = useMemo(() => {
    let totalKb = 0;
    let totalPortraits = 0;
    for (const st of archive.students) {
      for (const rec of st.records) {
        if (rec.photo_url) {
          totalPortraits += 1;
          totalKb += rec.photo_size_kb ?? 0;
        }
      }
    }
    return { totalKb, totalPortraits, quotaMb: 1024 };
  }, [archive.students]);

  const drawerStudent = useMemo(
    () => archive.students.find((s) => s.id === drawerStudentId) ?? null,
    [archive.students, drawerStudentId]
  );

  const handleNavigateDirectory = (preset?: Partial<DirectoryFilters>) => {
    setDirectoryFilters({ ...DEFAULT_FILTERS, ...preset });
    setActiveModule('directory');
    triggerHydrationPulse();
  };

  const downloadCsvFile = (filename: string, rows: string[][]) => {
    const escape = (val: string) =>
      val.includes(',') || val.includes('"') || val.includes('\n') || val.includes('\r')
        ? `"${val.replace(/"/g, '""')}"`
        : val;

    const csvString = `\uFEFF${rows.map((row) => row.map(escape).join(',')).join('\r\n')}`;
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleConfirmCsvExport = async (
    options: CsvExportOptions,
    matched: Array<{ student: StudentWithRecordsDTO; record: AcademicRecordDTO }>,
    filename: string
  ) => {
    const header = [
      'First Name',
      'Middle Initial',
      'Last Name',
      'Gender',
      'Address',
      'Phone Number',
      'Department',
      'Course/Strand',
      'Year Level',
      'Section',
      'Department Student ID',
      'School Year Graduated',
      'Portrait Status',
      'Portrait Size KB',
    ];

    const rows: string[][] = [header];
    for (const { student: st, record: rec } of matched) {
      const eligible = isGraduatingTier(rec.department, rec.year_level);
      const statusLabel = !eligible
        ? 'Locked (Non-Graduating)'
        : rec.photo_url
          ? 'JPEG Uploaded'
          : 'Pending Portrait';
      rows.push([
        st.first_name,
        st.middle_initial ?? '',
        st.last_name,
        st.gender ?? '',
        st.address,
        st.phone_number ?? '',
        rec.department,
        rec.course_or_strand ?? '',
        rec.year_level,
        rec.section ?? '',
        rec.department_student_id,
        rec.school_year_graduated ?? 'In Progress',
        statusLabel,
        rec.photo_size_kb != null ? String(rec.photo_size_kb) : '',
      ]);
    }

    downloadCsvFile(filename, rows);

    const scopeLabel =
      options.mode === 'complete'
        ? 'Complete Master List'
        : `${options.level === 'ALL' ? 'Filtered' : options.level}${
            options.listType === 'graduating' ? ' (Graduating)' : ''
          }`;

    setArchive((prev) => ({
      ...prev,
      auditLogs: appendAuditLog(
        prev.auditLogs,
        `Exported CSV (${scopeLabel}, ${matched.length} records): ${filename}`,
        'CSV Import'
      ),
    }));

    addToast(
      'CSV Exported',
      `Downloaded ${filename} (${matched.length} ${matched.length === 1 ? 'record' : 'records'}).`,
      'success'
    );
  };

  const handleExportMissingQueueCsv = (
    queue: Array<{ student: StudentWithRecordsDTO; record: AcademicRecordDTO }>
  ) => {
    if (queue.length === 0) {
      addToast('Queue Empty', 'No pending graduating portraits to export.', 'info');
      return;
    }
    const header = [
      'Department Student ID',
      'Last Name',
      'First Name',
      'Middle Initial',
      'Department',
      'Year Level',
      'SY Graduated',
      'Phone Number',
    ];
    const rows = [
      header,
      ...queue.map(({ student, record }) => [
        record.department_student_id,
        student.last_name,
        student.first_name,
        student.middle_initial ?? '',
        record.department,
        record.year_level,
        record.school_year_graduated ?? 'In Progress',
        student.phone_number ?? '',
      ]),
    ];
    downloadCsvFile('norminian-missing-portraits.csv', rows);
    addToast('Queue Exported', `${queue.length} pending graduating records exported.`, 'success');
  };

  const handleStudentModalSubmit = async (payload: StudentModalSubmitPayload) => {
    const nowIso = new Date().toISOString();

    const duplicateExists = archive.students.some((st) =>
      st.records.some(
        (rec) =>
          rec.id !== payload.recordId &&
          rec.department === payload.department &&
          rec.department_student_id.trim().toUpperCase() ===
            payload.department_student_id.trim().toUpperCase()
      )
    );

    if (duplicateExists) {
      addToast(
        'Duplicate Student ID',
        `${payload.department_student_id} already exists in ${payload.department}.`,
        'error'
      );
      return;
    }

    if (auth.isConnected) {
      const eligibleForPhoto = isGraduatingTier(payload.department, payload.year_level);
      const portraitToUpload = eligibleForPhoto ? payload.portraitOutput ?? null : null;
      const previousStudents = archive.students;

      if (payload.mode === 'create') {
        const tempStudentId = makeId('temp-st');
        const tempRecordId = makeId('temp-rec');
        const optimisticStudent: StudentWithRecordsDTO = {
          id: tempStudentId,
          first_name: payload.first_name,
          middle_initial: payload.middle_initial || null,
          last_name: payload.last_name,
          gender: payload.gender || null,
          address: payload.address,
          phone_number: payload.phone_number || null,
          created_at: nowIso,
          updated_at: nowIso,
          records: [
            {
              id: tempRecordId,
              student_id: tempStudentId,
              department: payload.department,
              department_student_id: payload.department_student_id,
              course_or_strand: payload.course_or_strand || null,
              section: payload.section || null,
              year_level: payload.year_level,
              school_year_graduated: payload.school_year_graduated || null,
              photo_url: portraitToUpload ? portraitToUpload.dataUrl : null,
              photo_size_kb: portraitToUpload ? portraitToUpload.compressedKb : null,
              created_at: nowIso,
              updated_at: nowIso,
            },
          ],
        };

        // 1. Instant Optimistic UI
        setStudentModalMode(null);
        setArchive((prev) => ({
          ...prev,
          students: [optimisticStudent, ...prev.students],
          auditLogs: appendAuditLog(
            prev.auditLogs,
            `Added ${payload.first_name} ${payload.last_name} (${payload.department_student_id}).`,
            'Student Record'
          ),
        }));

        // 2. Silent background persistence + ID swap (or rollback)
        try {
          let created = await createStudentInDb(
            {
              first_name: payload.first_name,
              middle_initial: payload.middle_initial || null,
              last_name: payload.last_name,
              gender: payload.gender || null,
              address: payload.address,
              phone_number: payload.phone_number || null,
              department: payload.department,
              department_student_id: payload.department_student_id,
              course_or_strand: payload.course_or_strand || null,
              section: payload.section || null,
              year_level: payload.year_level,
              school_year_graduated: payload.school_year_graduated || null,
            },
            actorName
          );
          const createdRecord = created.records[0];
          if (portraitToUpload && createdRecord) {
            const uploaded = await uploadPortraitInDb(
              created.id,
              createdRecord.id,
              portraitToUpload,
              actorName
            );
            created = {
              ...created,
              records: created.records.map((r) =>
                r.id === createdRecord.id
                  ? { ...r, photo_url: uploaded.photo_url, photo_size_kb: uploaded.photo_size_kb }
                  : r
              ),
            };
          }
          setArchive((prev) => ({
            ...prev,
            students: prev.students.map((st) => (st.id === tempStudentId ? created : st)),
          }));
        } catch (err) {
          setArchive((prev) => ({ ...prev, students: previousStudents }));
          addToast(
            'Save Failed — Reverted',
            err instanceof Error ? err.message : 'Unable to save student record to database.',
            'error'
          );
        }
        return;
      }

      if (payload.mode === 'edit' && payload.studentId && payload.recordId) {
        const targetStudentId = payload.studentId;
        const targetRecordId = payload.recordId;

        // 1. Instant Optimistic UI
        setStudentModalMode(null);
        setArchive((prev) => ({
          ...prev,
          students: prev.students.map((st) =>
            st.id === targetStudentId
              ? {
                  ...st,
                  first_name: payload.first_name,
                  middle_initial: payload.middle_initial || null,
                  last_name: payload.last_name,
                  gender: payload.gender || null,
                  address: payload.address,
                  phone_number: payload.phone_number || null,
                  updated_at: nowIso,
                  records: st.records.map((rec) =>
                    rec.id === targetRecordId
                      ? {
                          ...rec,
                          department: payload.department,
                          department_student_id: payload.department_student_id,
                          course_or_strand: payload.course_or_strand || null,
                          section: payload.section || null,
                          year_level: payload.year_level,
                          school_year_graduated: payload.school_year_graduated || null,
                          photo_url: !eligibleForPhoto
                            ? null
                            : portraitToUpload
                              ? portraitToUpload.dataUrl
                              : rec.photo_url,
                          photo_size_kb: !eligibleForPhoto
                            ? null
                            : portraitToUpload
                              ? portraitToUpload.compressedKb
                              : rec.photo_size_kb,
                          updated_at: nowIso,
                        }
                      : rec
                  ),
                }
              : st
          ),
          auditLogs: appendAuditLog(
            prev.auditLogs,
            `Updated academic stage ${payload.department_student_id} for ${payload.first_name} ${payload.last_name}.`,
            'Student Record'
          ),
        }));

        // 2. Silent background persistence (or rollback)
        try {
          let updated = await updateStudentInDb(
            targetStudentId,
            {
              first_name: payload.first_name,
              middle_initial: payload.middle_initial || null,
              last_name: payload.last_name,
              gender: payload.gender || null,
              address: payload.address,
              phone_number: payload.phone_number || null,
              record_id: targetRecordId,
              department: payload.department,
              department_student_id: payload.department_student_id,
              course_or_strand: payload.course_or_strand || null,
              section: payload.section || null,
              year_level: payload.year_level,
              school_year_graduated: payload.school_year_graduated || null,
            },
            actorName
          );
          if (portraitToUpload) {
            const uploaded = await uploadPortraitInDb(
              targetStudentId,
              targetRecordId,
              portraitToUpload,
              actorName
            );
            updated = {
              ...updated,
              records: updated.records.map((r) =>
                r.id === targetRecordId
                  ? { ...r, photo_url: uploaded.photo_url, photo_size_kb: uploaded.photo_size_kb }
                  : r
              ),
            };
          }
          setArchive((prev) => ({
            ...prev,
            students: prev.students.map((st) => (st.id === updated.id ? updated : st)),
          }));
        } catch (err) {
          setArchive((prev) => ({ ...prev, students: previousStudents }));
          addToast(
            'Update Failed — Reverted',
            err instanceof Error ? err.message : 'Unable to save student changes.',
            'error'
          );
        }
        return;
      }

      if (payload.mode === 'add-level' && payload.studentId) {
        const targetStudentId = payload.studentId;
        const tempRecordId = makeId('temp-rec');
        const optimisticRecord: AcademicRecordDTO = {
          id: tempRecordId,
          student_id: targetStudentId,
          department: payload.department,
          department_student_id: payload.department_student_id,
          course_or_strand: payload.course_or_strand || null,
          section: payload.section || null,
          year_level: payload.year_level,
          school_year_graduated: payload.school_year_graduated || null,
          photo_url: portraitToUpload ? portraitToUpload.dataUrl : null,
          photo_size_kb: portraitToUpload ? portraitToUpload.compressedKb : null,
          created_at: nowIso,
          updated_at: nowIso,
        };

        // 1. Instant Optimistic UI
        setStudentModalMode(null);
        setArchive((prev) => ({
          ...prev,
          students: prev.students.map((st) =>
            st.id === targetStudentId
              ? { ...st, updated_at: nowIso, records: [...st.records, optimisticRecord] }
              : st
          ),
          auditLogs: appendAuditLog(
            prev.auditLogs,
            `Linked ${payload.department} (${payload.year_level}, ${payload.department_student_id}) to ${payload.first_name} ${payload.last_name}.`,
            'Student Record'
          ),
        }));

        // 2. Silent background persistence + ID swap (or rollback)
        try {
          let newRec = await addAcademicLevelInDb(
            targetStudentId,
            {
              department: payload.department,
              department_student_id: payload.department_student_id,
              course_or_strand: payload.course_or_strand || null,
              section: payload.section || null,
              year_level: payload.year_level,
              school_year_graduated: payload.school_year_graduated || null,
            },
            actorName
          );
          if (portraitToUpload) {
            const uploaded = await uploadPortraitInDb(
              targetStudentId,
              newRec.id,
              portraitToUpload,
              actorName
            );
            newRec = {
              ...newRec,
              photo_url: uploaded.photo_url,
              photo_size_kb: uploaded.photo_size_kb,
            };
          }
          setArchive((prev) => ({
            ...prev,
            students: prev.students.map((st) =>
              st.id === targetStudentId
                ? {
                    ...st,
                    records: st.records.map((r) => (r.id === tempRecordId ? newRec : r)),
                  }
                : st
            ),
          }));
        } catch (err) {
          setArchive((prev) => ({ ...prev, students: previousStudents }));
          addToast(
            'Link Level Failed — Reverted',
            err instanceof Error ? err.message : 'Unable to attach academic level.',
            'error'
          );
        }
        return;
      }
      return;
    }

    const offlineEligible = isGraduatingTier(payload.department, payload.year_level);
    const offlinePortrait = offlineEligible ? payload.portraitOutput ?? null : null;

    if (payload.mode === 'create') {
      const studentId = makeId('st');
      const newStudent: StudentWithRecordsDTO = {
        id: studentId,
        first_name: payload.first_name,
        middle_initial: payload.middle_initial || null,
        last_name: payload.last_name,
        gender: payload.gender || null,
        address: payload.address,
        phone_number: payload.phone_number || null,
        created_at: nowIso,
        updated_at: nowIso,
        records: [
          {
            id: makeId('rec'),
            student_id: studentId,
            department: payload.department,
            department_student_id: payload.department_student_id,
            course_or_strand: payload.course_or_strand || null,
            section: payload.section || null,
            year_level: payload.year_level,
            school_year_graduated: payload.school_year_graduated || null,
            photo_url: offlinePortrait ? offlinePortrait.dataUrl : null,
            photo_size_kb: offlinePortrait ? offlinePortrait.compressedKb : null,
            created_at: nowIso,
            updated_at: nowIso,
          },
        ],
      };

      setArchive((prev) => ({
        ...prev,
        students: [newStudent, ...prev.students],
        auditLogs: appendAuditLog(
          prev.auditLogs,
          `Added ${payload.first_name} ${payload.last_name} (${payload.department_student_id}).`,
          'Student Record'
        ),
      }));
      addToast(
        'Student Added',
        `${payload.first_name} ${payload.last_name} archived in ${payload.department}.`,
        'success'
      );
    } else if (payload.mode === 'edit' && payload.studentId && payload.recordId) {
      setArchive((prev) => ({
        ...prev,
        students: prev.students.map((st) => {
          if (st.id !== payload.studentId) return st;
          return {
            ...st,
            first_name: payload.first_name,
            middle_initial: payload.middle_initial || null,
            last_name: payload.last_name,
            gender: payload.gender || null,
            address: payload.address,
            phone_number: payload.phone_number || null,
            updated_at: nowIso,
            records: st.records.map((rec) => {
              if (rec.id !== payload.recordId) return rec;
              const stillEligible = isGraduatingTier(payload.department, payload.year_level);
              return {
                ...rec,
                department: payload.department,
                department_student_id: payload.department_student_id,
                course_or_strand: payload.course_or_strand || null,
                section: payload.section || null,
                year_level: payload.year_level,
                school_year_graduated: payload.school_year_graduated || null,
                photo_url: stillEligible
                  ? offlinePortrait
                    ? offlinePortrait.dataUrl
                    : rec.photo_url
                  : null,
                photo_size_kb: stillEligible
                  ? offlinePortrait
                    ? offlinePortrait.compressedKb
                    : rec.photo_size_kb
                  : null,
                updated_at: nowIso,
              };
            }),
          };
        }),
        auditLogs: appendAuditLog(
          prev.auditLogs,
          `Updated academic stage ${payload.department_student_id} for ${payload.first_name} ${payload.last_name}.`,
          'Student Record'
        ),
      }));
      addToast('Record Updated', `Saved changes for ${payload.first_name} ${payload.last_name}.`, 'success');
    } else if (payload.mode === 'add-level' && payload.studentId) {
      const newRecord: AcademicRecordDTO = {
        id: makeId('rec'),
        student_id: payload.studentId,
        department: payload.department,
        department_student_id: payload.department_student_id,
        course_or_strand: payload.course_or_strand || null,
        section: payload.section || null,
        year_level: payload.year_level,
        school_year_graduated: payload.school_year_graduated || null,
        photo_url: offlinePortrait ? offlinePortrait.dataUrl : null,
        photo_size_kb: offlinePortrait ? offlinePortrait.compressedKb : null,
        created_at: nowIso,
        updated_at: nowIso,
      };
      setArchive((prev) => ({
        ...prev,
        students: prev.students.map((st) =>
          st.id === payload.studentId
            ? { ...st, updated_at: nowIso, records: [...st.records, newRecord] }
            : st
        ),
        auditLogs: appendAuditLog(
          prev.auditLogs,
          `Linked ${payload.department} (${payload.year_level}, ${payload.department_student_id}) to ${payload.first_name} ${payload.last_name}.`,
          'Student Record'
        ),
      }));
      addToast(
        'Academic Level Linked',
        `Attached ${payload.department} (${payload.year_level}) to ${payload.first_name} ${payload.last_name}.`,
        'success'
      );
    }

    setStudentModalMode(null);
  };

  const handleCommitCsvImport = async (rows: CsvPreviewRow[]) => {
    if (auth.isConnected) {
      try {
        const res = await commitCsvRowsInDb(rows, actorName);
        setArchive((prev) => ({
          ...prev,
          students: res.students,
          auditLogs: appendAuditLog(
            prev.auditLogs,
            `Imported CSV rows (${res.newProfilesCount} new profiles, ${res.linkedAlumniCount} linked alumni).`,
            'CSV Import'
          ),
        }));
        setCsvModalOpen(false);
        addToast(
          'CSV Roster Imported',
          `${res.newProfilesCount} new profiles created and ${res.linkedAlumniCount} existing alumni linked in Supabase.`,
          'success'
        );
      } catch (err) {
        addToast(
          'CSV Import Failed',
          err instanceof Error ? err.message : 'Failed to commit CSV roster to Supabase.',
          'error'
        );
      }
      return;
    }

    const nowIso = new Date().toISOString();
    let linkedCount = 0;
    let createdCount = 0;

    setArchive((prev) => {
      const nextStudents = [...prev.students];

      for (const row of rows) {
        const identityKey = `${row.first_name.trim().toLowerCase()}|${(
          row.middle_initial ?? ''
        )
          .trim()
          .toLowerCase()}|${row.last_name.trim().toLowerCase()}`;

        const existingIndex = nextStudents.findIndex(
          (st) =>
            `${st.first_name.trim().toLowerCase()}|${(st.middle_initial ?? '')
              .trim()
              .toLowerCase()}|${st.last_name.trim().toLowerCase()}` === identityKey
        );

        if (existingIndex >= 0) {
          const target = nextStudents[existingIndex];
          const newRec: AcademicRecordDTO = {
            id: makeId('rec'),
            student_id: target.id,
            department: row.department,
            department_student_id: row.department_student_id,
            course_or_strand: row.course_or_strand || null,
            year_level: row.year_level,
            school_year_graduated: row.school_year_graduated || null,
            photo_url: null,
            photo_size_kb: null,
            created_at: nowIso,
            updated_at: nowIso,
          };
          nextStudents[existingIndex] = {
            ...target,
            updated_at: nowIso,
            records: [...target.records, newRec],
          };
          linkedCount += 1;
        } else {
          const newId = makeId('st');
          const newRec: AcademicRecordDTO = {
            id: makeId('rec'),
            student_id: newId,
            department: row.department,
            department_student_id: row.department_student_id,
            course_or_strand: row.course_or_strand || null,
            year_level: row.year_level,
            school_year_graduated: row.school_year_graduated || null,
            photo_url: null,
            photo_size_kb: null,
            created_at: nowIso,
            updated_at: nowIso,
          };
          nextStudents.unshift({
            id: newId,
            first_name: row.first_name,
            middle_initial: row.middle_initial || null,
            last_name: row.last_name,
            address: row.address || 'Cabadbaran City, Agusan del Norte',
            phone_number: row.phone_number || null,
            created_at: nowIso,
            updated_at: nowIso,
            records: [newRec],
          });
          createdCount += 1;
        }
      }

      return {
        ...prev,
        students: nextStudents,
        auditLogs: appendAuditLog(
          prev.auditLogs,
          `Imported ${rows.length} CSV rows (${createdCount} new profiles, ${linkedCount} linked alumni).`,
          'CSV Import'
        ),
      };
    });

    setCsvModalOpen(false);
    addToast(
      'CSV Roster Imported',
      `${createdCount} new profiles created and ${linkedCount} existing alumni linked.`,
      'success'
    );
  };

  const handleSavePortrait = async (recordId: string, output: CompressedPortraitOutput) => {
    const nowIso = new Date().toISOString();
    const ownerStudent =
      portraitTarget?.student ??
      archive.students.find((st) => st.records.some((r) => r.id === recordId));
    const prevRecord = ownerStudent?.records.find((r) => r.id === recordId);

    if (auth.isConnected && !ownerStudent) {
      addToast('Upload Failed', 'Unable to find student record for portrait upload.', 'error');
      return;
    }

    const label = ownerStudent && prevRecord
      ? `${ownerStudent.first_name} ${ownerStudent.last_name} (${prevRecord.department_student_id})`
      : recordId;

    // 1. Instant Optimistic UI: close modal & show compressed preview immediately (<50ms)
    setPortraitTarget(null);
    setArchive((prev) => ({
      ...prev,
      students: prev.students.map((st) => ({
        ...st,
        records: st.records.map((rec) =>
          rec.id === recordId
            ? {
                ...rec,
                photo_url: output.dataUrl,
                photo_size_kb: output.compressedKb,
                updated_at: nowIso,
              }
            : rec
        ),
      })),
      auditLogs: appendAuditLog(
        prev.auditLogs,
        `Uploaded compressed JPEG portrait for ${label} (${output.originalKb} KB → ${output.compressedKb} KB).`,
        'Portrait'
      ),
    }));

    if (!auth.isConnected || !ownerStudent) {
      addToast(
        'Portrait Archived',
        `Compressed ${output.originalKb} KB → ${output.compressedKb} KB (${output.width}×${output.height}px).`,
        'success'
      );
      return;
    }

    // 2. Silent background upload + swap confirmed signed URL (or rollback on failure)
    try {
      const uploaded = await uploadPortraitInDb(ownerStudent.id, recordId, output, actorName);
      setArchive((prev) => ({
        ...prev,
        students: prev.students.map((st) =>
          st.id === ownerStudent.id
            ? {
                ...st,
                records: st.records.map((rec) =>
                  rec.id === recordId
                    ? {
                        ...rec,
                        photo_url: uploaded.photo_url,
                        photo_size_kb: uploaded.photo_size_kb,
                      }
                    : rec
                ),
              }
            : st
        ),
      }));
    } catch (err) {
      // Strict rollback to previous portrait snapshot
      setArchive((prev) => ({
        ...prev,
        students: prev.students.map((st) =>
          st.id === ownerStudent.id
            ? {
                ...st,
                records: st.records.map((rec) =>
                  rec.id === recordId
                    ? {
                        ...rec,
                        photo_url: prevRecord?.photo_url ?? null,
                        photo_size_kb: prevRecord?.photo_size_kb ?? null,
                      }
                    : rec
                ),
              }
            : st
        ),
      }));
      addToast(
        'Portrait Upload Failed — Reverted',
        err instanceof Error ? err.message : 'Unable to upload portrait to Supabase Storage.',
        'error'
      );
    }
  };

  const handleYearbookSubmit = async (
    payload: CreateYearbookPayload,
    existingId?: string,
    coverSelection?: CoverPhotoSelection
  ) => {
    const nowIso = new Date().toISOString();
    const tempId = existingId ?? makeId('temp-yb');
    const previousYearbooks = archive.yearbooks;
    const localCoverUrl = coverSelection?.removed
      ? null
      : coverSelection?.previewUrl ?? payload.cover_photo_url ?? undefined;

    // 1. Instant Optimistic UI: close modal & update catalog immediately (<50ms)
    setYearbookModalState({ open: false, editing: null });
    setArchive((prev) => ({
      ...prev,
      yearbooks: existingId
        ? prev.yearbooks.map((y) =>
            y.id === existingId
              ? {
                  ...y,
                  ...payload,
                  cover_photo_url:
                    localCoverUrl !== undefined ? localCoverUrl : y.cover_photo_url ?? null,
                  updated_at: nowIso,
                }
              : y
          )
        : [
            {
              id: tempId,
              ...payload,
              cover_photo_url: localCoverUrl ?? null,
              created_at: nowIso,
            },
            ...prev.yearbooks,
          ],
      auditLogs: appendAuditLog(
        prev.auditLogs,
        `${existingId ? 'Updated' : 'Created'} Yearbook "${payload.title}" (${payload.status}).`,
        'Yearbook'
      ),
    }));

    if (!auth.isConnected) {
      addToast('Yearbook Saved', `${payload.title} (${payload.status}).`, 'success');
      return;
    }

    // 2. Silent background persistence + cover upload (swap tempId -> real DB record, or rollback)
    try {
      let saved = await saveYearbookInDb(payload, existingId, actorName);
      if (coverSelection?.blob) {
        const signedCoverUrl = await uploadPublicationCoverInDb(
          'yearbooks',
          saved.id,
          coverSelection.blob,
          actorName
        );
        saved = { ...saved, cover_photo_url: signedCoverUrl };
      }
      setArchive((prev) => ({
        ...prev,
        yearbooks: prev.yearbooks.map((y) => (y.id === tempId ? saved : y)),
      }));
    } catch (err) {
      setArchive((prev) => ({ ...prev, yearbooks: previousYearbooks }));
      addToast(
        'Yearbook Save Failed — Reverted',
        err instanceof Error ? err.message : 'Unable to save yearbook to Supabase.',
        'error'
      );
    }
  };

  const handleSchoolPaperSubmit = async (
    payload: CreateSchoolPaperPayload,
    existingId?: string,
    coverSelection?: CoverPhotoSelection
  ) => {
    const nowIso = new Date().toISOString();
    const tempId = existingId ?? makeId('temp-sp');
    const previousPapers = archive.schoolPapers;
    const localCoverUrl = coverSelection?.removed
      ? null
      : coverSelection?.previewUrl ?? payload.cover_photo_url ?? undefined;

    // 1. Instant Optimistic UI: close modal & update catalog immediately (<50ms)
    setPaperModalState({ open: false, editing: null });
    setArchive((prev) => ({
      ...prev,
      schoolPapers: existingId
        ? prev.schoolPapers.map((p) =>
            p.id === existingId
              ? {
                  ...p,
                  ...payload,
                  release_date: payload.release_date ?? null,
                  cover_photo_url:
                    localCoverUrl !== undefined ? localCoverUrl : p.cover_photo_url ?? null,
                  updated_at: nowIso,
                }
              : p
          )
        : [
            {
              id: tempId,
              ...payload,
              release_date: payload.release_date ?? null,
              cover_photo_url: localCoverUrl ?? null,
              created_at: nowIso,
            },
            ...prev.schoolPapers,
          ],
      auditLogs: appendAuditLog(
        prev.auditLogs,
        `${existingId ? 'Updated' : 'Logged'} ${payload.category} "${payload.title}" (${payload.volume_issue}).`,
        'School Paper'
      ),
    }));

    if (!auth.isConnected) {
      addToast('Periodical Saved', `${payload.volume_issue} — ${payload.title}.`, 'success');
      return;
    }

    // 2. Silent background persistence + cover upload (swap tempId -> real DB record, or rollback)
    try {
      let saved = await saveSchoolPaperInDb(payload, existingId, actorName);
      if (coverSelection?.blob) {
        const signedCoverUrl = await uploadPublicationCoverInDb(
          'school-papers',
          saved.id,
          coverSelection.blob,
          actorName
        );
        saved = { ...saved, cover_photo_url: signedCoverUrl };
      }
      setArchive((prev) => ({
        ...prev,
        schoolPapers: prev.schoolPapers.map((p) => (p.id === tempId ? saved : p)),
      }));
    } catch (err) {
      setArchive((prev) => ({ ...prev, schoolPapers: previousPapers }));
      addToast(
        'Periodical Save Failed — Reverted',
        err instanceof Error ? err.message : 'Unable to save school paper issue to Supabase.',
        'error'
      );
    }
  };

  const handleBoardSubmit = async (payload: CreateBoardMemberPayload, existingId?: string) => {
    const tempId = existingId ?? makeId('temp-eb');
    const previousMembers = archive.boardMembers;

    // 1. Instant Optimistic UI
    setBoardModalState({ open: false, editing: null });
    setArchive((prev) => ({
      ...prev,
      boardMembers: existingId
        ? prev.boardMembers.map((m) => (m.id === existingId ? { ...m, ...payload } : m))
        : [{ id: tempId, ...payload }, ...prev.boardMembers],
      auditLogs: appendAuditLog(
        prev.auditLogs,
        `${existingId ? 'Updated RBAC permissions for' : 'Assigned'} ${payload.full_name} (${payload.role}).`,
        'RBAC'
      ),
    }));

    if (!auth.isConnected) {
      addToast('Masthead Updated', `${payload.full_name} (${payload.role}).`, 'success');
      return;
    }

    // 2. Silent background persistence (or rollback)
    try {
      const saved = await saveBoardMemberInDb(payload, existingId, actorName);
      setArchive((prev) => ({
        ...prev,
        boardMembers: prev.boardMembers.map((m) => (m.id === tempId ? saved : m)),
      }));
    } catch (err) {
      setArchive((prev) => ({ ...prev, boardMembers: previousMembers }));
      addToast(
        'Masthead Save Failed — Reverted',
        err instanceof Error ? err.message : 'Unable to save board member in Supabase.',
        'error'
      );
    }
  };

  const handleToggleMemberStatus = async (member: EditorialBoardDTO) => {
    const nextStatus = member.status === 'Active' ? 'Suspended' : 'Active';
    const previousMembers = archive.boardMembers;

    // 1. Instant Optimistic UI
    setArchive((prev) => ({
      ...prev,
      boardMembers: prev.boardMembers.map((m) =>
        m.id === member.id ? { ...m, status: nextStatus } : m
      ),
      auditLogs: appendAuditLog(
        prev.auditLogs,
        `Set Editorial Board status for ${member.full_name} to ${nextStatus}.`,
        'RBAC'
      ),
    }));

    if (!auth.isConnected) return;

    // 2. Silent background persistence (or rollback)
    try {
      const updated = await toggleBoardMemberStatusInDb(
        member.id,
        nextStatus,
        member.full_name,
        actorName
      );
      setArchive((prev) => ({
        ...prev,
        boardMembers: prev.boardMembers.map((m) => (m.id === member.id ? updated : m)),
      }));
    } catch (err) {
      setArchive((prev) => ({ ...prev, boardMembers: previousMembers }));
      addToast(
        'Status Update Failed — Reverted',
        err instanceof Error ? err.message : 'Unable to update member status in Supabase.',
        'error'
      );
    }
  };

  const handleDeleteBoardMember = async (member: EditorialBoardDTO) => {
    const previousMembers = archive.boardMembers;

    // 1. Instant Optimistic UI
    setArchive((prev) => ({
      ...prev,
      boardMembers: prev.boardMembers.filter((m) => m.id !== member.id),
      auditLogs: appendAuditLog(
        prev.auditLogs,
        `Removed ${member.full_name} from Editorial Board.`,
        'RBAC'
      ),
    }));

    if (!auth.isConnected) return;

    // 2. Silent background delete (or restore snapshot on failure)
    try {
      await deleteBoardMemberInDb(member.id, member.full_name, actorName);
    } catch (err) {
      setArchive((prev) => ({ ...prev, boardMembers: previousMembers }));
      addToast(
        'Remove Failed — Reverted',
        err instanceof Error ? err.message : 'Unable to remove board member from Supabase.',
        'error'
      );
    }
  };

  const handleToggleVerifyGraduate = async (
    student: StudentWithRecordsDTO,
    record: AcademicRecordDTO,
    nextVerified: boolean
  ) => {
    const fullName = `${student.first_name} ${student.last_name}`.trim();
    if (nextVerified && (!record.photo_url || !record.photo_url.trim())) {
      addToast(
        'Portrait Required',
        'Upload a graduating portrait photo first before verifying for the Alumni Archive.',
        'error'
      );
      return;
    }

    const prevVerified = record.is_verified ?? false;
    const prevVerifiedAt = record.verified_at ?? null;
    const optimisticVerifiedAt = nextVerified ? new Date().toISOString() : null;

    const applyVerifyState = (isVer: boolean, verAt: string | null) => {
      setArchive((prev) => ({
        ...prev,
        students: prev.students.map((st) =>
          st.id === student.id
            ? {
                ...st,
                records: st.records.map((rec) =>
                  rec.id === record.id
                    ? { ...rec, is_verified: isVer, verified_at: verAt }
                    : rec
                ),
              }
            : st
        ),
      }));
      setStudentInfoTarget((prev) =>
        prev && prev.record.id === record.id
          ? {
              student: {
                ...prev.student,
                records: prev.student.records.map((rec) =>
                  rec.id === record.id
                    ? { ...rec, is_verified: isVer, verified_at: verAt }
                    : rec
                ),
              },
              record: { ...prev.record, is_verified: isVer, verified_at: verAt },
            }
          : prev
      );
    };

    // 1. Instant Optimistic UI
    applyVerifyState(nextVerified, optimisticVerifiedAt);

    if (!auth.isConnected) return;

    // 2. Silent background persistence (or rollback)
    try {
      const updatedRecord = await verifyAcademicRecordInDb(
        student.id,
        record.id,
        nextVerified,
        fullName,
        actorName
      );
      applyVerifyState(Boolean(updatedRecord.is_verified), updatedRecord.verified_at ?? null);
    } catch (err) {
      applyVerifyState(prevVerified, prevVerifiedAt);
      addToast(
        'Verification Failed — Reverted',
        err instanceof Error ? err.message : 'Unable to update verification status.',
        'error'
      );
    }
  };

  const verifiedAlumniCount = useMemo(
    () =>
      archive.students.reduce(
        (count, st) =>
          count + st.records.filter((rec) => isVerifiedAlumniArchiveRecord(rec)).length,
        0
      ),
    [archive.students]
  );

  useEffect(() => {
    if (!auth.isConnected) return;
    let cancelled = false;
    void fetchClaimingLogsInDb()
      .then((logs) => {
        if (!cancelled) setClaimingLogs(logs);
      })
      .catch(() => {
        // Non-blocking: claiming logs table can load empty if offline
      });
    return () => {
      cancelled = true;
    };
  }, [auth.isConnected]);

  // Real-time sync for Yearbook & School Papers Claiming transactions
  useEffect(() => {
    if (!auth.isConnected || !supabaseClient) return;
    const channel = supabaseClient
      .channel('claiming-logs-live')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'claiming_logs' },
        (payload) => {
          const incoming = payload.new as ClaimingLogDTO;
          if (!incoming || !incoming.id) return;

          setClaimingLogs((prev) =>
            prev.some((existing) => existing.id === incoming.id) ? prev : [incoming, ...prev]
          );

          const claimsYearbook = incoming.item_type === 'yearbook' || incoming.item_type === 'both';
          const claimsPapers =
            incoming.item_type === 'school_papers' || incoming.item_type === 'both';

          setArchive((prev) => ({
            ...prev,
            students: prev.students.map((st) =>
              st.id === incoming.student_id
                ? {
                    ...st,
                    yearbook_claimed: claimsYearbook ? true : st.yearbook_claimed,
                    school_papers_claimed: claimsPapers ? true : st.school_papers_claimed,
                    records: st.records.map((rec) =>
                      rec.id === incoming.record_id
                        ? {
                            ...rec,
                            yearbook_claimed: claimsYearbook ? true : rec.yearbook_claimed,
                            yearbook_claimed_at: claimsYearbook
                              ? incoming.claimed_at
                              : rec.yearbook_claimed_at,
                            school_papers_claimed: claimsPapers ? true : rec.school_papers_claimed,
                            school_papers_claimed_at: claimsPapers
                              ? incoming.claimed_at
                              : rec.school_papers_claimed_at,
                          }
                        : rec
                    ),
                  }
                : st
            ),
          }));
        }
      )
      .subscribe();

    return () => {
      void supabaseClient?.removeChannel(channel);
    };
  }, [auth.isConnected]);

  const handleApproveClaim = useCallback(
    async (payload: CreateClaimPayload) => {
      const claimsYearbook = payload.item_type === 'yearbook' || payload.item_type === 'both';
      const claimsPapers = payload.item_type === 'school_papers' || payload.item_type === 'both';
      const nowIso = new Date().toISOString();
      const optimisticId = makeId('clm-opt');

      const optimisticLog: ClaimingLogDTO = {
        id: optimisticId,
        student_id: payload.student_id,
        record_id: payload.record_id ?? null,
        institutional_student_id: payload.institutional_student_id,
        student_full_name: payload.student_full_name,
        department: payload.department,
        course_or_strand: payload.course_or_strand ?? null,
        school_year: payload.school_year ?? null,
        item_type: payload.item_type,
        verification_method: payload.verification_method,
        approved_by_staff_id: payload.approved_by_staff_id ?? null,
        approved_by_name: payload.approved_by_name,
        remarks: payload.remarks ?? null,
        claimed_at: nowIso,
      };

      // Capture previous student snapshot for instant rollback if persistence fails
      let previousStudentSnapshot: StudentWithRecordsDTO | null = null;

      // 1. Optimistic UI update: mark claimed & prepend log immediately (<16ms)
      setClaimingLogs((prev) => [optimisticLog, ...prev]);
      setArchive((prev) => ({
        ...prev,
        students: prev.students.map((st) => {
          if (st.id !== payload.student_id) return st;
          previousStudentSnapshot = st;
          return {
            ...st,
            yearbook_claimed: claimsYearbook ? true : st.yearbook_claimed,
            school_papers_claimed: claimsPapers ? true : st.school_papers_claimed,
            records: st.records.map((rec) =>
              rec.id === payload.record_id
                ? {
                    ...rec,
                    yearbook_claimed: claimsYearbook ? true : rec.yearbook_claimed,
                    yearbook_claimed_at: claimsYearbook ? nowIso : rec.yearbook_claimed_at,
                    school_papers_claimed: claimsPapers ? true : rec.school_papers_claimed,
                    school_papers_claimed_at: claimsPapers ? nowIso : rec.school_papers_claimed_at,
                  }
                : rec
            ),
          };
        }),
      }));

      if (!auth.isConnected) {
        addToast(
          'Claim Approved & Logged',
          `Recorded release for ${payload.student_full_name}.`,
          'success'
        );
        return;
      }

      // 2. Persist to Supabase in background and reconcile (or rollback on error)
      try {
        const savedLog = await createClaimInDb(payload);
        setClaimingLogs((prev) => {
          const withoutOptimistic = prev.filter((item) => item.id !== optimisticId);
          if (withoutOptimistic.some((item) => item.id === savedLog.id)) {
            return withoutOptimistic;
          }
          return [savedLog, ...withoutOptimistic];
        });
        setArchive((prev) => ({
          ...prev,
          students: prev.students.map((st) =>
            st.id === payload.student_id
              ? {
                  ...st,
                  records: st.records.map((rec) =>
                    rec.id === payload.record_id
                      ? {
                          ...rec,
                          yearbook_claimed_at: claimsYearbook
                            ? savedLog.claimed_at
                            : rec.yearbook_claimed_at,
                          school_papers_claimed_at: claimsPapers
                            ? savedLog.claimed_at
                            : rec.school_papers_claimed_at,
                        }
                      : rec
                  ),
                }
              : st
          ),
        }));
        addToast(
          'Claim Approved & Logged',
          `Recorded release for ${payload.student_full_name}.`,
          'success'
        );
      } catch (err) {
        // Rollback optimistic state cleanly
        setClaimingLogs((prev) => prev.filter((item) => item.id !== optimisticId));
        if (previousStudentSnapshot) {
          const rollbackStudent = previousStudentSnapshot;
          setArchive((prev) => ({
            ...prev,
            students: prev.students.map((st) =>
              st.id === payload.student_id ? rollbackStudent : st
            ),
          }));
        }
        addToast(
          'Claim Failed — Rolled Back',
          err instanceof Error ? err.message : 'Unable to save claim transaction.',
          'error'
        );
        throw err;
      }
    },
    [auth.isConnected, addToast]
  );

  const handleBindStudentRfid = async (studentId: string, rfidUid: string) => {
    const prevRfid = archive.students.find((s) => s.id === studentId)?.rfid_uid ?? null;

    // 1. Instant Optimistic UI
    setArchive((prev) => ({
      ...prev,
      students: prev.students.map((st) =>
        st.id === studentId ? { ...st, rfid_uid: rfidUid } : st
      ),
    }));

    if (!auth.isConnected) return;

    // 2. Silent background persistence (or rollback)
    try {
      await bindStudentRfidInDb(studentId, rfidUid);
    } catch (err) {
      setArchive((prev) => ({
        ...prev,
        students: prev.students.map((st) =>
          st.id === studentId ? { ...st, rfid_uid: prevRfid } : st
        ),
      }));
      addToast(
        'RFID Link Failed — Reverted',
        err instanceof Error ? err.message : 'Unable to link RFID card.',
        'error'
      );
    }
  };

  if (!auth.isAuthReady) {
    return (
      <MotionConfig reducedMotion="user">
        <SystemLoadingScreen message="Connecting to NORMI Publication Archive..." />
      </MotionConfig>
    );
  }

  const handleSignInWithBurst = async (email: string, password: string) => {
    await auth.signIn(email, password);
    setLoginSuccessBurstOpen(true);
  };

  if (auth.requiresLogin) {
    return (
      <MotionConfig reducedMotion="user">
        <AuthPage
          initialError={auth.authError}
          isPasswordRecovery={auth.isPasswordRecovery}
          onSignIn={handleSignInWithBurst}
          onSignInWithGoogle={auth.signInWithGoogle}
          onSignUpWithOtp={auth.signUpWithOtp}
          onVerifySignUpOtp={auth.verifySignUpOtp}
          onResendSignUpOtp={auth.resendSignUpOtp}
          onSendPasswordReset={auth.sendPasswordReset}
          onUpdatePassword={auth.updatePassword}
          onCancelPasswordRecovery={auth.cancelPasswordRecovery}
        />
        <ToastBanner toasts={toasts} onDismiss={dismissToast} />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <LayoutGroup>
        <NormiPortalEntry phase={introPhase} />

        <AppShell
          introPhase={introPhase}
          introRunKey={introRunKey}
          activeModule={activeModule}
          onSelectModule={handleSelectModule}
          counts={{
            students: archive.students.length,
            alumniArchive: verifiedAlumniCount,
            claimingLogs: claimingLogs.length,
            yearbooks: archive.yearbooks.length,
            schoolPapers: archive.schoolPapers.length,
            boardMembers: archive.boardMembers.length,
          }}
          storageStats={storageStats}
          searchValue={directoryFilters.search}
          onSearchChange={(val) => {
            setDirectoryFilters((prev) => ({ ...prev, search: val }));
            if (val.trim() && activeModule !== 'directory') {
              handleSelectModule('directory');
            }
          }}
          onSearchSubmit={() => {
            if (activeModule !== 'directory') {
              handleSelectModule('directory');
            }
          }}
          actorName={actorName}
          actorRole={actorRole}
          actorInitials={actorInitials}
          actorAvatarUrl={auth.userAvatarUrl}
          userEmail={auth.userEmail}
          boardMembers={archive.boardMembers}
          isSuperAdmin={isSuperAdmin}
          isSupabaseConnected={auth.isConnected}
          onSignOut={() => void auth.signOut()}
        >
          <AnimatePresence mode="wait">
            {isHydrating ? (
              <motion.div
                key={`skeleton-${activeModule}-${dashboardSyFilter}`}
                initial={{ opacity: 0.4 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2, ease: EDITORIAL_EASE }}
              >
                <ModuleSkeleton module={activeModule} />
              </motion.div>
            ) : (
              <motion.div
                key={`hydrated-${activeModule}-${dashboardSyFilter}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.34, ease: EDITORIAL_EASE }}
              >
                {activeModule === 'dashboard' && (
                  <DashboardView
                    students={archive.students}
                    yearbooks={archive.yearbooks}
                    schoolPapers={archive.schoolPapers}
                    auditLogs={archive.auditLogs}
                    claimingLogs={claimingLogs}
                    selectedSchoolYear={dashboardSyFilter}
                    availableSchoolYears={availableSchoolYears}
                    onChangeSchoolYear={handleChangeDashboardSy}
                    onNavigateDirectory={handleNavigateDirectory}
                    onNavigateYearbooks={() => handleSelectModule('yearbooks')}
                    onNavigateSchoolPapers={() => handleSelectModule('school-papers')}
                    onNavigateClaiming={() => handleSelectModule('claiming')}
                    onOpenCsvImport={() => setCsvModalOpen(true)}
                    onOpenPortraitUpload={(student, record) =>
                      setPortraitTarget({ student, record })
                    }
                    onOpenProgressionDrawer={(student) => setDrawerStudentId(student.id)}
                    onExportMissingQueueCsv={handleExportMissingQueueCsv}
                  />
                )}

                {activeModule === 'directory' && (
                  <StudentsView
                    students={archive.students}
                    filters={directoryFilters}
                    availableSchoolYears={availableSchoolYears}
                    onUpdateFilters={(next) =>
                      setDirectoryFilters((prev) => ({ ...prev, ...next }))
                    }
                    onResetFilters={() => setDirectoryFilters(DEFAULT_FILTERS)}
                    onOpenAddStudent={() => setStudentModalMode({ type: 'create' })}
                    onOpenEditStudent={(student, record) =>
                      setStudentModalMode({ type: 'edit', student, record })
                    }
                    onOpenStudentInfo={(student, record) =>
                      setStudentInfoTarget({ student, record })
                    }
                    onOpenCsvImport={() => setCsvModalOpen(true)}
                    onOpenProgressionDrawer={(student) => setDrawerStudentId(student.id)}
                  />
                )}

                {activeModule === 'alumni-archive' && (
                  <AlumniArchiveView
                    students={archive.students}
                    onExportToast={(msg) => addToast('Alumni Archive Export', msg, 'success')}
                  />
                )}

                {activeModule === 'claiming' && (
                  <ClaimingView
                    students={archive.students}
                    claimingLogs={claimingLogs}
                    actorName={actorName}
                    actorStaffId={auth.activeMember?.id ?? null}
                    onApproveClaim={handleApproveClaim}
                    onBindRfid={handleBindStudentRfid}
                    onInfoToast={(title, msg) => addToast(title, msg, 'success')}
                    onErrorToast={(title, msg) => addToast(title, msg, 'error')}
                  />
                )}

                {activeModule === 'yearbooks' && (
                  <YearbooksView
                    yearbooks={archive.yearbooks}
                    students={archive.students}
                    onOpenNewYearbook={() => setYearbookModalState({ open: true, editing: null })}
                    onOpenEditYearbook={(yb) => setYearbookModalState({ open: true, editing: yb })}
                    onInspectBatchRoster={(sy) =>
                      handleNavigateDirectory({ schoolYear: sy, photoStatus: 'ALL' })
                    }
                  />
                )}

                {activeModule === 'school-papers' && (
                  <SchoolPapersView
                    schoolPapers={archive.schoolPapers}
                    onOpenNewPaper={() => setPaperModalState({ open: true, editing: null })}
                    onOpenEditPaper={(paper) => setPaperModalState({ open: true, editing: paper })}
                  />
                )}

                {activeModule === 'editorial-board' && isSuperAdmin && (
                  <EditorialBoardView
                    boardMembers={archive.boardMembers}
                    currentUserEmail={auth.userEmail}
                    onOpenAssignMember={() => setBoardModalState({ open: true, editing: null })}
                    onOpenEditPermissions={(member) =>
                      setBoardModalState({ open: true, editing: member })
                    }
                    onToggleMemberStatus={handleToggleMemberStatus}
                    onDeleteMember={handleDeleteBoardMember}
                  />
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </AppShell>

        {/* Academic Progression Slide-Over Drawer */}
        <ProgressionDrawer
          student={drawerStudent}
          onClose={() => setDrawerStudentId(null)}
          onEditStudent={(student, record) =>
            setStudentModalMode({ type: 'edit', student, record })
          }
          onAddNextLevel={(student) => setStudentModalMode({ type: 'add-level', student })}
        />

        {/* Modals */}
        <StudentInfoModal
          target={studentInfoTarget}
          onClose={() => setStudentInfoTarget(null)}
          onToggleVerify={handleToggleVerifyGraduate}
        />

        <StudentModal
          mode={studentModalMode}
          availableSchoolYears={availableSchoolYears}
          onClose={() => setStudentModalMode(null)}
          onSubmit={handleStudentModalSubmit}
        />

        <CsvExportModal
          open={csvExportModalOpen}
          students={archive.students}
          availableSchoolYears={availableSchoolYears}
          onClose={() => setCsvExportModalOpen(false)}
          onConfirmExport={handleConfirmCsvExport}
        />

        <CsvImportModal
          open={csvModalOpen}
          existingStudents={archive.students}
          onClose={() => setCsvModalOpen(false)}
          onCommitImport={handleCommitCsvImport}
          onErrorToast={(title, msg) => addToast(title, msg, 'error')}
        />

        <PortraitUploadModal
          target={portraitTarget}
          onClose={() => setPortraitTarget(null)}
          onSavePortrait={handleSavePortrait}
          onErrorToast={(title, msg) => addToast(title, msg, 'error')}
        />

        <YearbookModal
          open={yearbookModalState.open}
          editing={yearbookModalState.editing}
          onClose={() => setYearbookModalState({ open: false, editing: null })}
          onSubmit={handleYearbookSubmit}
        />

        <SchoolPaperModal
          open={paperModalState.open}
          editing={paperModalState.editing}
          onClose={() => setPaperModalState({ open: false, editing: null })}
          onSubmit={handleSchoolPaperSubmit}
        />

        <BoardMemberModal
          open={boardModalState.open}
          editing={boardModalState.editing}
          onClose={() => setBoardModalState({ open: false, editing: null })}
          onSubmit={handleBoardSubmit}
        />

        <ToastBanner toasts={toasts} onDismiss={dismissToast} />
        <LoginSuccessBurst
          open={loginSuccessBurstOpen && !onboardingModalOpen}
          userName={actorName}
          onClose={() => setLoginSuccessBurstOpen(false)}
        />
        <RoleOnboardingModal
          open={onboardingModalOpen}
          userId={auth.user?.id ?? null}
          userName={actorName}
          authProvider={auth.authProvider}
          initialAvatarUrl={auth.userAvatarUrl}
          onComplete={(claimedRole, updatedMember, finalAvatarUrl) => {
            setOnboardingModalOpen(false);
            if (updatedMember) {
              const mergedMember: EditorialBoardDTO = {
                ...updatedMember,
                avatar_url: finalAvatarUrl ?? updatedMember.avatar_url ?? null,
              };
              setArchive((prev) => ({
                ...prev,
                boardMembers: prev.boardMembers.map((m) =>
                  m.id === mergedMember.id ? mergedMember : m
                ),
              }));
            } else {
              void refreshLiveArchive();
            }
            addToast(
              'Welcome to NORMI Publication',
              `Your profile and role as ${claimedRole.role_name} are ready.`,
              'success'
            );
          }}
        />
      </LayoutGroup>
    </MotionConfig>
  );
}

export default App;
