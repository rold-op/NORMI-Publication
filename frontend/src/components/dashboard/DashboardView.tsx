import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  BookStack,
  Camera,
  Clock,
  Download,
  JournalPage,
  ShieldCheck,
  Table2Columns,
  UserBadgeCheck,
} from 'iconoir-react';
import {
  DEPARTMENT_ORDER,
  GRADUATING_TIER_MAP,
  isGraduatingTier,
  type AcademicRecordDTO,
  type Department,
  type StudentWithRecordsDTO,
} from '@api/contracts/students.contract';
import type { ClaimingLogDTO } from '@api/contracts/claiming.contract';
import type { EditorialAuditLogDTO } from '@api/contracts/editorialBoard.contract';
import type { SchoolPaperDTO } from '@api/contracts/schoolPapers.contract';
import type { YearbookDTO } from '@api/contracts/yearbooks.contract';
import { HoverDropdown } from '../common/HoverDropdown';
import { UiButton } from '../common/UiButton';
import { DashboardClaimingPanel } from './DashboardClaimingPanel';
import {
  AnimatedCounter,
  EDITORIAL_EASE,
  ScrollReveal,
  StaggerContainer,
  StaggerItem,
} from '../motion/MotionPrimitives';

interface DashboardViewProps {
  students: StudentWithRecordsDTO[];
  yearbooks: YearbookDTO[];
  schoolPapers: SchoolPaperDTO[];
  auditLogs: EditorialAuditLogDTO[];
  claimingLogs: ClaimingLogDTO[];
  selectedSchoolYear: string;
  availableSchoolYears: string[];
  onChangeSchoolYear: (sy: string) => void;
  onNavigateDirectory: (filters?: {
    department?: string;
    yearLevel?: string;
    photoStatus?: string;
    schoolYear?: string;
  }) => void;
  onNavigateYearbooks: () => void;
  onNavigateSchoolPapers: () => void;
  onNavigateClaiming: () => void;
  onOpenCsvImport: () => void;
  onOpenPortraitUpload: (student: StudentWithRecordsDTO, record: AcademicRecordDTO) => void;
  onOpenProgressionDrawer: (student: StudentWithRecordsDTO) => void;
  onExportMissingQueueCsv: (
    queue: Array<{ student: StudentWithRecordsDTO; record: AcademicRecordDTO }>
  ) => void;
}

const LOG_BADGE_MAP: Record<EditorialAuditLogDTO['action_type'], string> = {
  'CSV Import': 'bg-brand-soft text-brand',
  Portrait: 'bg-brand-soft text-brand',
  Yearbook: 'bg-gold-soft text-gold-ink',
  'School Paper': 'bg-brand-soft text-brand',
  'Student Record': 'bg-canvas text-ink-primary border border-hairline',
  RBAC: 'bg-gold-soft text-gold-ink',
};

export function DashboardView({
  students,
  yearbooks,
  schoolPapers,
  auditLogs,
  claimingLogs,
  selectedSchoolYear,
  availableSchoolYears,
  onChangeSchoolYear,
  onNavigateDirectory,
  onNavigateYearbooks,
  onNavigateSchoolPapers,
  onNavigateClaiming,
  onOpenPortraitUpload,
  onExportMissingQueueCsv,
}: DashboardViewProps) {
  const [hoveredDept, setHoveredDept] = useState<Department | null>(null);

  const allRecords = students.flatMap((st) =>
    st.records.map((rec) => ({ student: st, record: rec }))
  );

  const syFilteredRecords =
    selectedSchoolYear === 'ALL'
      ? allRecords
      : allRecords.filter(({ record }) => record.school_year_graduated === selectedSchoolYear);

  const graduatingRecords = syFilteredRecords.filter(({ record }) =>
    isGraduatingTier(record.department, record.year_level)
  );
  const uploadedGraduating = graduatingRecords.filter(({ record }) => Boolean(record.photo_url));
  const missingQueue = graduatingRecords.filter(({ record }) => !record.photo_url);

  const completionPct =
    graduatingRecords.length === 0
      ? 0
      : Math.round((uploadedGraduating.length / graduatingRecords.length) * 100);

  const multiStageStudents = students.filter((st) => st.records.length >= 2);

  const allUploadedPortraits = allRecords.filter(({ record }) => Boolean(record.photo_url));
  const totalStorageKb = allUploadedPortraits.reduce(
    (sum, { record }) => sum + (record.photo_size_kb ?? 0),
    0
  );
  const avgKb =
    allUploadedPortraits.length === 0
      ? 0
      : Math.round(totalStorageKb / allUploadedPortraits.length);

  const formattedStorage =
    totalStorageKb >= 1024
      ? `${(totalStorageKb / 1024).toFixed(2)} MB`
      : `${totalStorageKb.toLocaleString()} KB`;

  const latestYearbook = yearbooks[0];
  const latestPaper = schoolPapers[0];

  const syOptions = [
    { value: 'ALL', label: 'All School Years' },
    ...availableSchoolYears.map((sy) => ({ value: sy, label: `SY ${sy}` })),
  ];

  const formatTimestamp = (iso: string) => {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return date.toLocaleString('en-PH', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const deptStats = DEPARTMENT_ORDER.map((dept: Department) => {
    const gradLevel = GRADUATING_TIER_MAP[dept];
    const deptGrad = graduatingRecords.filter(({ record }) => record.department === dept);
    const deptReady = deptGrad.filter(({ record }) => Boolean(record.photo_url));
    const pct =
      deptGrad.length === 0 ? 0 : Math.round((deptReady.length / deptGrad.length) * 100);
    return {
      dept,
      gradLevel,
      ready: deptReady.length,
      total: deptGrad.length,
      pct,
    };
  });

  // Default featured column is the highest readiness tier when none is hovered
  const featuredDept =
    hoveredDept ??
    deptStats.reduce(
      (best, cur) => (cur.pct >= best.pct ? cur : best),
      deptStats[0]
    ).dept;

  const getLogIcon = (type: EditorialAuditLogDTO['action_type']) => {
    if (type === 'Portrait') return Camera;
    if (type === 'Yearbook') return BookStack;
    if (type === 'School Paper') return JournalPage;
    if (type === 'RBAC') return ShieldCheck;
    if (type === 'CSV Import') return Table2Columns;
    return UserBadgeCheck;
  };

  return (
    <section id="view-dashboard" className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="typo-page-title">Overview Dashboard</h2>
          <p className="mt-1 text-[13.5px] text-ink-secondary">
            Track graduation photos, student records, yearbooks, and school papers at a glance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <HoverDropdown
            value={selectedSchoolYear}
            options={syOptions}
            placeholder="All School Years"
            onChange={onChangeSchoolYear}
            className="w-44"
          />
        </div>
      </div>

      {/* Row 1: 4 Executive KPI Cards */}
      <StaggerContainer className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StaggerItem hoverLift className="card-archival p-5">
          <p className="typo-meta-header">Portrait Completion</p>
          <p className="mt-2 text-[28px] font-bold leading-none tracking-[-0.03em] text-ink-primary">
            <AnimatedCounter value={completionPct} suffix="%" />
          </p>
          <div className="mt-4 flex items-center gap-2">
            <span className="tabular-nums rounded-full bg-brand-soft px-2.5 py-0.5 text-[11.5px] font-semibold text-brand">
              {uploadedGraduating.length} of {graduatingRecords.length}
            </span>
            <span className="text-[12px] text-ink-secondary">uploaded portraits</span>
          </div>
        </StaggerItem>

        <StaggerItem hoverLift className="card-archival p-5">
          <p className="typo-meta-header">Archived Student Profiles</p>
          <p className="mt-2 text-[28px] font-bold leading-none tracking-[-0.03em] text-ink-primary">
            <AnimatedCounter value={students.length} />
          </p>
          <div className="mt-4 flex items-center gap-2">
            <span className="tabular-nums rounded-full bg-gold-soft px-2.5 py-0.5 text-[11.5px] font-semibold text-gold-ink">
              {multiStageStudents.length} Multi-Stage
            </span>
            <span className="tabular-nums text-[12px] text-ink-secondary">
              {allRecords.length} stage records
            </span>
          </div>
        </StaggerItem>

        <StaggerItem hoverLift className="card-archival p-5">
          <p className="typo-meta-header">Photo Storage Used</p>
          <p className="tabular-nums mt-2 text-[28px] font-bold leading-none tracking-[-0.03em] text-ink-primary">
            {totalStorageKb >= 1024 ? (
              formattedStorage
            ) : (
              <AnimatedCounter value={totalStorageKb} suffix=" KB" />
            )}
          </p>
          <div className="mt-4 flex items-center gap-2">
            <span className="tabular-nums rounded-full bg-brand-soft px-2.5 py-0.5 text-[11.5px] font-semibold text-brand">
              Avg. {avgKb} KB
            </span>
            <span className="tabular-nums text-[12px] text-ink-secondary">/ 1,024 MB quota</span>
          </div>
        </StaggerItem>

        <StaggerItem hoverLift className="card-archival p-5">
          <p className="typo-meta-header">Latest Publications</p>
          <div className="mt-3 space-y-2">
            <div className="flex items-center justify-between gap-2 text-[12.5px]">
              <span className="truncate font-semibold text-ink-primary">
                {latestYearbook ? latestYearbook.title : 'No Yearbook'}
              </span>
              <button
                type="button"
                onClick={onNavigateYearbooks}
                className="shrink-0 text-[12px] font-semibold text-brand hover:underline"
              >
                Yearbooks →
              </button>
            </div>
            <div className="flex items-center justify-between gap-2 text-[12.5px]">
              <span className="truncate font-medium text-ink-secondary">
                {latestPaper ? latestPaper.title : 'No Issue'}
              </span>
              <button
                type="button"
                onClick={onNavigateSchoolPapers}
                className="shrink-0 text-[12px] font-semibold text-brand hover:underline"
              >
                School Papers →
              </button>
            </div>
          </div>
        </StaggerItem>
      </StaggerContainer>

      {/* Row 2: Centerpiece Vertical Bar Chart Card (Reference Overview Chart Layout) */}
      <ScrollReveal>
        <div className="card-archival p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="typo-card-heading">Graduation Photo Progress</h3>
            <p className="text-[12.5px] text-ink-secondary">
              Click any bar to view graduating students for that level.
            </p>
          </div>
          <span className="tabular-nums self-start rounded-full border border-hairline bg-canvas px-3 py-1 text-[11.5px] font-semibold text-ink-secondary sm:self-auto">
            6 Graduating Levels
          </span>
        </div>

        {/* Vertical Bar Chart Canvas */}
        <div className="relative mt-4 pt-12">
          <div className="flex items-start gap-4">
            {/* Y-Axis Scale aligned to exact 168px plot area */}
            <div className="tabular-nums hidden h-[168px] flex-col justify-between text-right text-[11.5px] font-medium leading-none text-ink-secondary sm:flex">
              <span>100%</span>
              <span>75%</span>
              <span>50%</span>
              <span>25%</span>
              <span>0%</span>
            </div>

            {/* Gridlines + 6 Bar Columns */}
            <div className="relative flex-1">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 flex h-[168px] flex-col justify-between"
              >
                {[0, 1, 2, 3, 4].map((line) => (
                  <div
                    key={line}
                    className={`w-full border-t ${
                      line === 4 ? 'border-hairline' : 'border-dashed border-hairline'
                    }`}
                  />
                ))}
              </div>

              <div className="relative z-10 grid grid-cols-3 gap-3 sm:grid-cols-6 sm:gap-5">
                {deptStats.map(({ dept, gradLevel, ready, total, pct }, idx) => {
                  const isFeatured = featuredDept === dept;
                  const barHeightPx = Math.max(12, Math.round((pct / 100) * 168));

                  return (
                    <button
                      key={dept}
                      type="button"
                      onMouseEnter={() => setHoveredDept(dept)}
                      onMouseLeave={() => setHoveredDept(null)}
                      onFocus={() => setHoveredDept(dept)}
                      onBlur={() => setHoveredDept(null)}
                      onClick={() =>
                        onNavigateDirectory({
                          department: dept,
                          yearLevel: gradLevel,
                          schoolYear: selectedSchoolYear,
                        })
                      }
                      className="group relative flex flex-col items-center focus:outline-none"
                    >
                      {/* Floating White Tooltip Callout */}
                      <div
                        className={`pointer-events-none absolute -top-12 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-xl border border-hairline bg-surface px-2.5 py-1.5 text-left shadow-md transition-opacity duration-150 ${
                          isFeatured ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                        }`}
                      >
                        <p className="text-[10.5px] font-medium text-ink-secondary">{gradLevel}</p>
                        <p className="tabular-nums flex items-center gap-1.5 text-[12px] font-bold text-ink-primary">
                          <span className="inline-block h-2 w-2 rounded-full bg-brand" />
                          <span>
                            {ready}/{total} ({pct}%)
                          </span>
                        </p>
                      </div>

                      {/* Exact 168px Vertical Column Track (Bottom-Anchored scaleY Reveal) */}
                      <div className="flex h-[168px] w-full items-end justify-center px-1 sm:px-2">
                        <motion.div
                          initial={{ scaleY: 0 }}
                          animate={{ scaleY: 1 }}
                          transition={{
                            duration: 0.55,
                            delay: idx * 0.04,
                            ease: EDITORIAL_EASE,
                          }}
                          className={`w-full max-w-[54px] rounded-t-xl ${
                            isFeatured ? 'readiness-bar-active' : 'readiness-bar-idle'
                          }`}
                          style={{ height: `${barHeightPx}px`, transformOrigin: 'bottom' }}
                        />
                      </div>

                      {/* X-Axis Label below 0% baseline */}
                      <div className="mt-2.5 text-center">
                        <p
                          className={`text-[12.5px] transition-colors ${
                            isFeatured
                              ? 'font-bold text-ink-primary'
                              : 'font-medium text-ink-secondary group-hover:text-ink-primary'
                          }`}
                        >
                          {dept}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
        </div>
      </ScrollReveal>

      {/* Row 2.5: Yearbook & School Papers Claiming Overview & Recent Records Panel */}
      <ScrollReveal delay={0.04}>
        <DashboardClaimingPanel
          students={students}
          claimingLogs={claimingLogs}
          availableSchoolYears={availableSchoolYears}
          onNavigateClaiming={onNavigateClaiming}
        />
      </ScrollReveal>

      {/* Row 3: 5/7 Split (Missing Portrait Queue | Recent Activity Table) */}
      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
        {/* Left Column: Missing Portrait Queue */}
        <ScrollReveal delay={0.05} className="lg:col-span-5">
          <div className="card-archival flex h-full flex-col p-5">
            <div className="flex items-center justify-between gap-2 border-b border-hairline pb-3">
              <div>
                <h3 className="typo-card-heading">Missing Portrait Queue</h3>
                <p className="mt-0.5 text-[12px] text-ink-secondary">
                  Graduating candidates awaiting compressed JPEG upload.
                </p>
              </div>
              <UiButton
                variant="secondary"
                size="sm"
                onClick={() => onExportMissingQueueCsv(missingQueue)}
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export List</span>
              </UiButton>
            </div>

            <div className="mt-3 h-64 space-y-1 overflow-y-auto">
              {missingQueue.length === 0 ? (
                <div className="rounded-xl border border-hairline bg-brand-soft/60 p-4 text-center">
                  <p className="text-[13px] font-semibold text-brand">
                    All graduating portraits uploaded
                  </p>
                  <p className="mt-1 text-[12px] text-ink-secondary">
                    Zero pending graduating records for this school year filter.
                  </p>
                </div>
              ) : (
                missingQueue.map(({ student, record }) => (
                  <div
                    key={record.id}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-ink-primary">
                        {student.last_name}, {student.first_name} {student.middle_initial ?? ''}
                      </p>
                      <p className="tabular-nums mt-0.5 truncate text-[11.5px] text-ink-secondary">
                        {record.department_student_id} • {record.department} ({record.year_level})
                      </p>
                    </div>
                    <UiButton
                      variant="gold"
                      size="sm"
                      onClick={() => onOpenPortraitUpload(student, record)}
                      className="shrink-0"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      <span>Upload JPEG</span>
                    </UiButton>
                  </div>
                ))
              )}
            </div>
          </div>
        </ScrollReveal>

        {/* Right Column: Editorial Activity Log Table (matched height & scroll to Missing Portrait Queue) */}
        <ScrollReveal delay={0.06} className="lg:col-span-7">
          <div className="card-archival flex h-full flex-col p-5">
            <div className="flex items-center justify-between gap-2 border-b border-hairline pb-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-soft text-brand">
                  <Clock className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="typo-card-heading">Recent Activity</h3>
                  <p className="mt-0.5 text-[12px] text-ink-secondary">
                    Latest updates to the student directory, yearbooks, and school papers.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-3 h-64 overflow-auto">
              <table className="min-w-full border-collapse text-left">
                <thead className="sticky top-0 z-10 bg-canvas">
                  <tr className="rounded-lg bg-canvas">
                    <th className="typo-meta-header rounded-l-lg px-3.5 py-2.5">Activity</th>
                    <th className="typo-meta-header px-3.5 py-2.5">Staff</th>
                    <th className="typo-meta-header px-3.5 py-2.5">Timestamp</th>
                    <th className="typo-meta-header rounded-r-lg px-3.5 py-2.5 text-right">
                      Module
                    </th>
                  </tr>
                </thead>
                <tbody className="text-[12.5px]">
                  {auditLogs.slice(0, 25).map((log) => {
                    const Icon = getLogIcon(log.action_type);
                    return (
                      <tr key={log.id} className="transition-colors hover:bg-brand-soft/40">
                        <td className="px-3.5 py-3">
                          <div className="flex items-start gap-2.5">
                            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
                              <Icon className="h-3.5 w-3.5" />
                            </span>
                            <span className="leading-snug text-ink-primary">{log.action}</span>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-3 font-medium text-ink-secondary">
                          {log.actor_name}
                        </td>
                        <td className="tabular-nums whitespace-nowrap px-3.5 py-3 text-ink-secondary">
                          {formatTimestamp(log.created_at)}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-3 text-right">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${LOG_BADGE_MAP[log.action_type]}`}
                          >
                            {log.action_type}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
