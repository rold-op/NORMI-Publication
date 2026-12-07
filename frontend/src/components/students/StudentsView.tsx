import {
  Camera,
  ClockRotateRight,
  EditPencil,
  Lock,
  Plus,
  Refresh,
  Search,
  Table2Columns,
} from 'iconoir-react';
import {
  DEPARTMENT_ORDER,
  DEPARTMENT_YEAR_LEVELS,
  getAvailableBaseSections,
  getAvailableCourses,
  getAvailableStrands,
  isGraduatingTier,
  matchesSectionFilter,
  type AcademicRecordDTO,
  type Department,
  type StudentWithRecordsDTO,
} from '@api/contracts/students.contract';
import { HoverDropdown } from '../common/HoverDropdown';
import { UiButton } from '../common/UiButton';
import { ScrollReveal } from '../motion/MotionPrimitives';

export interface DirectoryFilters {
  search: string;
  department: string;
  yearLevel: string;
  section: string;
  strand: string;
  course: string;
  photoStatus: string;
  schoolYear: string;
}

interface StudentsViewProps {
  students: StudentWithRecordsDTO[];
  filters: DirectoryFilters;
  availableSchoolYears: string[];
  onUpdateFilters: (next: Partial<DirectoryFilters>) => void;
  onResetFilters: () => void;
  onOpenAddStudent: () => void;
  onOpenEditStudent: (student: StudentWithRecordsDTO, record: AcademicRecordDTO) => void;
  onOpenStudentInfo: (student: StudentWithRecordsDTO, record: AcademicRecordDTO) => void;
  onOpenCsvImport: () => void;
  onOpenProgressionDrawer: (student: StudentWithRecordsDTO) => void;
}

export function StudentsView({
  students,
  filters,
  availableSchoolYears,
  onUpdateFilters,
  onResetFilters,
  onOpenAddStudent,
  onOpenEditStudent,
  onOpenStudentInfo,
  onOpenCsvImport,
  onOpenProgressionDrawer,
}: StudentsViewProps) {
  const flatRows = students.flatMap((student) =>
    student.records.map((record) => ({ student, record }))
  );

  const graduatingAll = flatRows.filter(({ record }) =>
    isGraduatingTier(record.department, record.year_level)
  );
  const uploadedAll = graduatingAll.filter(({ record }) => Boolean(record.photo_url));
  const pendingAll = graduatingAll.filter(({ record }) => !record.photo_url);

  const departmentOptions = [
    { value: 'ALL', label: 'All Departments' },
    ...DEPARTMENT_ORDER.map((dept) => ({ value: dept, label: dept })),
  ];

  const yearLevelPool =
    filters.department !== 'ALL'
      ? DEPARTMENT_YEAR_LEVELS[filters.department as Department]
      : Array.from(new Set(Object.values(DEPARTMENT_YEAR_LEVELS).flat()));

  const yearLevelOptions = [
    { value: 'ALL', label: 'All Year Levels' },
    ...yearLevelPool.map((lvl) => ({ value: lvl, label: lvl })),
  ];

  const activeDept = filters.department as Department | 'ALL';

  const sectionPool = getAvailableBaseSections(activeDept);

  const sectionOptions = [
    { value: 'ALL', label: 'All Sections' },
    ...sectionPool.map((sec) => ({ value: sec, label: sec })),
  ];

  const strandPool = getAvailableStrands(
    filters.yearLevel !== 'ALL' ? filters.yearLevel : undefined
  );

  const strandOptions = [
    { value: 'ALL', label: 'All Strands' },
    ...strandPool.map((st) => ({ value: st, label: st })),
  ];

  const coursePool = getAvailableCourses(activeDept);

  const courseOptions = [
    { value: 'ALL', label: 'All Courses' },
    ...coursePool.map((c) => ({ value: c, label: c })),
  ];

  const photoStatusOptions = [
    { value: 'ALL', label: 'All Photo Statuses' },
    { value: 'UPLOADED', label: 'JPEG Uploaded' },
    { value: 'PENDING', label: 'Pending Graduating Photo' },
    { value: 'LOCKED', label: 'Locked (Non-Graduating)' },
  ];

  const schoolYearOptions = [
    { value: 'ALL', label: 'All School Years' },
    ...availableSchoolYears.map((sy) => ({ value: sy, label: `SY ${sy}` })),
    { value: 'IN_PROGRESS', label: 'In Progress' },
  ];

  const filteredRows = flatRows.filter(({ student, record }) => {
    const query = filters.search.trim().toLowerCase();
    if (query) {
      const fullName = `${student.first_name} ${student.middle_initial ?? ''} ${student.last_name}`.toLowerCase();
      const haystack = `${fullName} ${record.department_student_id} ${record.course_or_strand ?? ''}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    if (filters.department !== 'ALL' && record.department !== filters.department) {
      return false;
    }

    if (filters.yearLevel !== 'ALL' && record.year_level !== filters.yearLevel) {
      return false;
    }

    if (!matchesSectionFilter(record.section, filters.section)) {
      return false;
    }

    if (
      filters.strand !== 'ALL' &&
      (record.course_or_strand ?? '') !== filters.strand &&
      !(record.section ?? '').startsWith(`${filters.strand} - `)
    ) {
      return false;
    }

    if (filters.course !== 'ALL' && (record.course_or_strand ?? '') !== filters.course) {
      return false;
    }

    const eligible = isGraduatingTier(record.department, record.year_level);
    if (filters.photoStatus === 'UPLOADED' && !(eligible && record.photo_url)) return false;
    if (filters.photoStatus === 'PENDING' && !(eligible && !record.photo_url)) return false;
    if (filters.photoStatus === 'LOCKED' && eligible) return false;

    if (filters.schoolYear === 'IN_PROGRESS' && record.school_year_graduated) return false;
    if (
      filters.schoolYear !== 'ALL' &&
      filters.schoolYear !== 'IN_PROGRESS' &&
      record.school_year_graduated !== filters.schoolYear
    ) {
      return false;
    }

    return true;
  });

  return (
    <section id="view-directory" className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="typo-page-title">Student Directory</h2>
          <p className="mt-1 text-[13.5px] text-ink-secondary">
            Manage student records from Kinder to Masteral and upload graduation photos for graduating levels.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <UiButton variant="secondary" size="md" onClick={onOpenCsvImport}>
            <Table2Columns className="h-4 w-4" />
            <span>Import Student List</span>
          </UiButton>
          <UiButton variant="primary" size="md" onClick={onOpenAddStudent}>
            <Plus className="h-4 w-4" />
            <span>Add Student</span>
          </UiButton>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card-archival p-5">
          <p className="typo-meta-header">Total Archived Students</p>
          <p className="tabular-nums mt-2 text-[28px] font-bold leading-none tracking-[-0.03em] text-ink-primary">
            {students.length}
          </p>
          <p className="tabular-nums mt-3.5 text-[12px] text-ink-secondary">
            {flatRows.length} enrollment stage records
          </p>
        </div>
        <div className="card-archival p-5">
          <p className="typo-meta-header">Graduating Tier Records</p>
          <p className="tabular-nums mt-2 text-[28px] font-bold leading-none tracking-[-0.03em] text-ink-primary">
            {graduatingAll.length}
          </p>
          <p className="mt-3.5 text-[12px] text-ink-secondary">Portrait upload unlocked</p>
        </div>
        <div className="card-archival p-5">
          <p className="typo-meta-header">Uploaded Portraits (JPEG Ready)</p>
          <p className="tabular-nums mt-2 text-[28px] font-bold leading-none tracking-[-0.03em] text-brand">
            {uploadedAll.length}
          </p>
          <p className="mt-3.5 text-[12px] text-ink-secondary">Compressed 800×800px 80%</p>
        </div>
        <div className="card-archival p-5">
          <p className="typo-meta-header">Pending Graduating Photos</p>
          <p className="tabular-nums mt-2 text-[28px] font-bold leading-none tracking-[-0.03em] text-gold-ink">
            {pendingAll.length}
          </p>
          <p className="mt-3.5 text-[12px] text-ink-secondary">Action needed before press</p>
        </div>
      </div>

      {/* Filter Bar (overflow-visible so hover dropdowns never clip) */}
      <div className="card-archival p-4 overflow-visible">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-12">
          <div className="relative xl:col-span-4">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => onUpdateFilters({ search: e.target.value })}
              placeholder="Search name, student ID, or course..."
              className="w-full rounded-xl bg-[#EDF4EF] py-2 pl-9 pr-3 text-[13px] text-ink-primary placeholder:text-ink-secondary focus:bg-[#EDF4EF] focus:outline-none"
            />
          </div>

          <div className="xl:col-span-2">
            <HoverDropdown
              value={filters.department}
              options={departmentOptions}
              placeholder="All Departments"
              onChange={(val) =>
                onUpdateFilters({
                  department: val,
                  yearLevel: 'ALL',
                  section: 'ALL',
                  strand: 'ALL',
                  course: 'ALL',
                })
              }
            />
          </div>

          <div className="xl:col-span-2">
            <HoverDropdown
              value={filters.yearLevel}
              options={yearLevelOptions}
              placeholder="All Year Levels"
              onChange={(val) =>
                onUpdateFilters({
                  yearLevel: val,
                  section: 'ALL',
                  strand: 'ALL',
                })
              }
            />
          </div>

          <div className="xl:col-span-2">
            <HoverDropdown
              value={filters.photoStatus}
              options={photoStatusOptions}
              placeholder="All Photo Statuses"
              onChange={(val) => onUpdateFilters({ photoStatus: val })}
            />
          </div>

          <div className="xl:col-span-2">
            <HoverDropdown
              value={filters.schoolYear}
              options={schoolYearOptions}
              placeholder="All School Years"
              onChange={(val) => onUpdateFilters({ schoolYear: val })}
            />
          </div>
        </div>

        {/* Section, Strand & Course Filter Row */}
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <HoverDropdown
            value={filters.section}
            options={sectionOptions}
            placeholder="All Sections"
            onChange={(val) => onUpdateFilters({ section: val })}
          />
          <HoverDropdown
            value={filters.strand}
            options={strandOptions}
            placeholder="All Strands"
            onChange={(val) =>
              onUpdateFilters({
                strand: val,
                section: 'ALL',
                course: val !== 'ALL' ? 'ALL' : filters.course,
              })
            }
          />
          <HoverDropdown
            value={filters.course}
            options={courseOptions}
            placeholder="All Courses"
            onChange={(val) =>
              onUpdateFilters({
                course: val,
                strand: val !== 'ALL' ? 'ALL' : filters.strand,
                section: val !== 'ALL' ? 'ALL' : filters.section,
              })
            }
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12px] text-ink-secondary">
          <span className="tabular-nums">
            Showing <strong className="text-ink-primary">{filteredRows.length}</strong> of{' '}
            {flatRows.length} academic records
          </span>
          <UiButton variant="subtle" size="sm" onClick={onResetFilters}>
            <Refresh className="h-3.5 w-3.5" />
            <span>Reset filters</span>
          </UiButton>
        </div>
      </div>

      {/* Data Table */}
      <ScrollReveal>
        <div className="card-archival overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-hairline bg-canvas">
                <th className="typo-meta-header whitespace-nowrap px-4 py-3">Portrait</th>
                <th className="typo-meta-header whitespace-nowrap px-4 py-3">Student Name &amp; Dept. ID</th>
                <th className="typo-meta-header whitespace-nowrap px-4 py-3">Department &amp; Course / Year</th>
                <th className="typo-meta-header whitespace-nowrap px-4 py-3 text-center">SY Graduated</th>
                <th className="typo-meta-header whitespace-nowrap px-4 py-3">Contact &amp; Address</th>
                <th className="typo-meta-header whitespace-nowrap px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="text-[13px]">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-ink-secondary">
                    No student academic records match the active filter criteria.
                  </td>
                </tr>
              ) : (
                filteredRows.map(({ student, record }) => {
                  const eligible = isGraduatingTier(record.department, record.year_level);
                  const levelCount = student.records.length;

                  return (
                    <tr
                      key={record.id}
                      className="transition-colors hover:bg-brand-soft/50"
                    >
                      {/* Portrait (Read-Only Indicator) */}
                      <td className="px-4 py-3">
                        {eligible ? (
                          record.photo_url ? (
                            <div className="h-12 w-10 cursor-default select-none overflow-hidden rounded-md border border-hairline bg-canvas">
                              <img
                                src={record.photo_url}
                                alt={`${student.first_name} ${student.last_name}`}
                                className="pointer-events-none h-full w-full select-none object-cover"
                              />
                            </div>
                          ) : (
                            <div
                              aria-label="Pending graduating portrait"
                              className="flex h-12 w-10 cursor-default select-none items-center justify-center rounded-md border border-dashed border-gold bg-gold-soft text-gold-ink"
                            >
                              <Camera className="h-4 w-4" />
                            </div>
                          )
                        ) : (
                          <div
                            aria-label={`Locked: portrait reserved for ${GRADUATING_TIER_MAP[record.department]} in ${record.department}`}
                            className="flex h-12 w-10 cursor-default select-none items-center justify-center rounded-md border border-hairline bg-canvas text-ink-secondary"
                          >
                            <Lock className="h-4 w-4" />
                          </div>
                        )}
                      </td>

                      {/* Student Name & Dept ID */}
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenStudentInfo(student, record)}
                            className="text-left font-semibold text-ink-primary hover:text-brand hover:underline"
                          >
                            {student.last_name}, {student.first_name}{' '}
                            {student.middle_initial ?? ''}
                          </button>
                          <span className="tabular-nums inline-flex h-[20px] w-fit shrink-0 items-center justify-center whitespace-nowrap rounded-full border border-hairline bg-canvas px-2 text-[11px] font-medium leading-none tracking-[0.01em] text-ink-secondary">
                            {levelCount} {levelCount === 1 ? 'Level' : 'Levels'}
                          </span>
                        </div>
                        <p className="tabular-nums mt-0.5 text-[12px] font-medium text-ink-secondary">
                          {record.department_student_id}
                        </p>
                      </td>

                      {/* Department & Course / Year */}
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink-primary">
                          {record.department} • {record.year_level}
                        </p>
                        <p className="mt-0.5 text-[12px] text-ink-secondary">
                          {record.course_or_strand || 'General Curriculum'}
                          {record.section ? ` • ${record.section}` : ''}
                        </p>
                      </td>

                      {/* SY Graduated & Read-Only Status Indicator */}
                      <td className="whitespace-nowrap px-4 py-3 text-center align-middle">
                        <div className="inline-flex w-[126px] flex-col items-stretch gap-1.5 text-center">
                          <p className="tabular-nums cursor-default text-center text-[13px] font-medium leading-tight text-ink-primary">
                            {record.school_year_graduated
                              ? `SY ${record.school_year_graduated}`
                              : 'In Progress'}
                          </p>
                          {!eligible ? (
                            <span className="inline-flex h-[22px] w-full cursor-default select-none items-center justify-center gap-1 whitespace-nowrap rounded-full border border-hairline bg-canvas px-2.5 text-[11px] font-medium leading-none tracking-[0.01em] text-ink-secondary">
                              <Lock className="h-3 w-3 shrink-0" />
                              <span>Locked</span>
                            </span>
                          ) : record.photo_url ? (
                            <span className="tabular-nums inline-flex h-[22px] w-full cursor-default select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-brand-soft px-2.5 text-[11px] font-medium leading-none tracking-[0.01em] text-brand">
                              <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                              <span>JPEG • {record.photo_size_kb ?? 0} KB</span>
                            </span>
                          ) : (
                            <span className="inline-flex h-[22px] w-full cursor-default select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-gold-soft px-2.5 text-[11px] font-medium leading-none tracking-[0.01em] text-gold-ink">
                              <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                              <span>Pending Portrait</span>
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Contact & Address */}
                      <td className="max-w-[220px] px-4 py-3">
                        <p className="tabular-nums font-medium text-ink-primary">
                          {student.phone_number || '—'}
                        </p>
                        <p
                          title={student.address}
                          className="mt-0.5 truncate text-[12px] text-ink-secondary"
                        >
                          {student.address}
                        </p>
                      </td>

                      {/* Actions */}
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2.5">
                          <UiButton
                            variant="secondary"
                            size="sm"
                            onClick={() => onOpenProgressionDrawer(student)}
                          >
                            <ClockRotateRight className="h-3.5 w-3.5" />
                            <span>History</span>
                          </UiButton>
                          <UiButton
                            variant="secondary"
                            size="sm"
                            onClick={() => onOpenEditStudent(student, record)}
                          >
                            <EditPencil className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </UiButton>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        </div>
      </ScrollReveal>
    </section>
  );
}

const GRADUATING_TIER_MAP: Record<Department, string> = {
  Kinder: 'Kinder',
  Elementary: 'Grade 6',
  'Junior High': 'Grade 10',
  'Senior High': 'Grade 12',
  College: '4th Year',
  Masteral: 'Masteral',
};
