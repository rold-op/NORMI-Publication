import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle,
  Download,
  WarningTriangle,
  Xmark,
} from 'iconoir-react';
import {
  buildExportCsvFilename,
  COLLEGE_DEPARTMENT_NAMES,
  DEPARTMENT_ORDER,
  DEPARTMENT_YEAR_LEVELS,
  filterRecordsForCsvExport,
  getAvailableBaseSections,
  getAvailableCourses,
  getAvailableStrands,
  getCollegeCoursesByDepartment,
  type AcademicRecordDTO,
  type CsvExportListType,
  type CsvExportMode,
  type CsvExportOptions,
  type Department,
  type StudentWithRecordsDTO,
} from '@api/contracts/students.contract';
import { HoverDropdown } from '../common/HoverDropdown';
import { UiButton } from '../common/UiButton';

interface CsvExportModalProps {
  open: boolean;
  students: StudentWithRecordsDTO[];
  availableSchoolYears: string[];
  onClose: () => void;
  onConfirmExport: (
    options: CsvExportOptions,
    matched: Array<{ student: StudentWithRecordsDTO; record: AcademicRecordDTO }>,
    filename: string
  ) => Promise<void> | void;
}

const DEFAULT_OPTIONS: CsvExportOptions = {
  mode: 'complete',
  level: 'ALL',
  collegeDepartment: 'ALL',
  course: 'ALL',
  strand: 'ALL',
  gradeYearLevel: 'ALL',
  section: 'ALL',
  listType: 'all',
  schoolYear: 'ALL',
};

export function CsvExportModal({
  open,
  students,
  availableSchoolYears,
  onClose,
  onConfirmExport,
}: CsvExportModalProps) {
  const [step, setStep] = useState<'configure' | 'confirm'>('configure');
  const [options, setOptions] = useState<CsvExportOptions>(DEFAULT_OPTIONS);
  const [isExporting, setIsExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Reset modal state cleanly whenever reopened
  useEffect(() => {
    if (open) {
      setStep('configure');
      setOptions(DEFAULT_OPTIONS);
      setIsExporting(false);
      setErrorMsg(null);
    }
  }, [open]);

  // Esc key closes modal unless actively downloading
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isExporting) {
        onClose();
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, isExporting, onClose]);

  const matchedRecords = useMemo(
    () => filterRecordsForCsvExport(students, options),
    [students, options]
  );

  const previewFilename = useMemo(() => buildExportCsvFilename(options), [options]);

  // Dynamic Elementary sections pulled from actual records (sorted A-Z)
  const elementarySections = useMemo(() => {
    const set = new Set<string>();
    for (const st of students) {
      for (const rec of st.records) {
        if (
          rec.department === 'Elementary' &&
          rec.section &&
          (options.gradeYearLevel === 'ALL' || rec.year_level === options.gradeYearLevel)
        ) {
          set.add(rec.section);
        }
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [students, options.gradeYearLevel]);

  if (!open) return null;

  const levelOptions = [
    { value: 'ALL', label: 'All Levels' },
    ...DEPARTMENT_ORDER.map((dept) => ({ value: dept, label: dept })),
  ];

  const collegeDeptOptions = [
    { value: 'ALL', label: 'All Departments' },
    ...COLLEGE_DEPARTMENT_NAMES.map((d) => ({ value: d, label: d })),
  ];

  const collegeCourseOptions = [
    { value: 'ALL', label: 'All Courses' },
    ...getCollegeCoursesByDepartment(options.collegeDepartment).map((c) => ({
      value: c,
      label: c,
    })),
  ];

  const masteralCourseOptions = [
    { value: 'ALL', label: 'All Courses' },
    ...getAvailableCourses('Masteral').map((c) => ({ value: c, label: c })),
  ];

  const gradeYearOptions =
    options.level !== 'ALL'
      ? [
          {
            value: 'ALL',
            label: options.level === 'College' ? 'All Year Levels' : 'All Grade Levels',
          },
          ...DEPARTMENT_YEAR_LEVELS[options.level].map((lvl) => ({ value: lvl, label: lvl })),
        ]
      : [{ value: 'ALL', label: 'All Grade / Year Levels' }];

  const shsStrandOptions = [
    { value: 'ALL', label: 'All Strands' },
    ...getAvailableStrands(
      options.gradeYearLevel !== 'ALL' ? options.gradeYearLevel : undefined
    ).map((st) => ({ value: st, label: st })),
  ];

  const sectionOptions = (() => {
    if (options.level === 'Junior High') {
      return [
        { value: 'ALL', label: 'All Sections' },
        ...getAvailableBaseSections('Junior High').map((sec) => ({
          value: sec,
          label:
            options.gradeYearLevel !== 'ALL'
              ? `${options.gradeYearLevel} - ${sec}`
              : `Section ${sec}`,
        })),
      ];
    }
    if (options.level === 'Senior High') {
      return [
        { value: 'ALL', label: 'All Sections' },
        ...getAvailableBaseSections('Senior High').map((sec) => ({
          value: sec,
          label: options.strand !== 'ALL' ? `${options.strand} - ${sec}` : `Section ${sec}`,
        })),
      ];
    }
    if (options.level === 'Elementary') {
      return [
        { value: 'ALL', label: 'All Sections' },
        ...elementarySections.map((sec) => ({ value: sec, label: sec })),
      ];
    }
    return [{ value: 'ALL', label: 'All Sections' }];
  })();

  const schoolYearOptions = [
    { value: 'ALL', label: 'All School Years' },
    ...availableSchoolYears.map((sy) => ({ value: sy, label: `SY ${sy}` })),
    { value: 'IN_PROGRESS', label: 'In Progress' },
  ];

  const handleModeChange = (mode: CsvExportMode) => {
    setErrorMsg(null);
    if (mode === 'complete') {
      setOptions((prev) => ({
        ...DEFAULT_OPTIONS,
        mode: 'complete',
        listType: prev.listType,
        schoolYear: prev.schoolYear,
      }));
    } else {
      setOptions((prev) => ({ ...prev, mode: 'filtered' }));
    }
  };

  const handleLevelChange = (val: string) => {
    setErrorMsg(null);
    setOptions((prev) => ({
      ...prev,
      level: val as Department | 'ALL',
      collegeDepartment: 'ALL',
      course: 'ALL',
      strand: 'ALL',
      gradeYearLevel: 'ALL',
      section: 'ALL',
    }));
  };

  const handleCollegeDeptChange = (val: string) => {
    setErrorMsg(null);
    setOptions((prev) => ({
      ...prev,
      collegeDepartment: val,
      course: 'ALL',
    }));
  };

  const handleGradeYearChange = (val: string) => {
    setErrorMsg(null);
    setOptions((prev) => ({
      ...prev,
      gradeYearLevel: val,
      strand: prev.level === 'Senior High' ? 'ALL' : prev.strand,
      section: 'ALL',
    }));
  };

  const handleStrandChange = (val: string) => {
    setErrorMsg(null);
    setOptions((prev) => ({
      ...prev,
      strand: val,
      section: 'ALL',
    }));
  };

  const handleListTypeChange = (listType: CsvExportListType) => {
    setErrorMsg(null);
    setOptions((prev) => ({ ...prev, listType }));
  };

  const handleConfirmClick = async () => {
    if (matchedRecords.length === 0 || isExporting) return;
    setIsExporting(true);
    setErrorMsg(null);
    try {
      await onConfirmExport(options, matchedRecords, previewFilename);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to generate CSV export. Please try again.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const canProceed = matchedRecords.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="csv-export-modal-title"
    >
      <div
        className="fixed inset-0 bg-ink-primary/40"
        onClick={() => {
          if (!isExporting) onClose();
        }}
      />

      <div className="relative z-10 flex h-[630px] max-h-[92vh] w-full max-w-2xl flex-col overflow-visible rounded-2xl bg-surface shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between px-6 py-4">
          <div>
            <p className="typo-meta-header">
              {step === 'configure' ? 'Step 1 of 2 • Export Options' : 'Step 2 of 2 • Confirm Export'}
            </p>
            <h3 id="csv-export-modal-title" className="typo-card-heading mt-0.5">
              {step === 'configure' ? 'Export Student Records (CSV)' : 'Review & Confirm CSV Export'}
            </h3>
          </div>
          <UiButton
            variant="subtle"
            size="icon"
            disabled={isExporting}
            onClick={onClose}
            aria-label="Close export modal"
          >
            <Xmark className="h-4 w-4" />
          </UiButton>
        </div>

        {/* Body (fixed flex-1 height, overflow-visible so HoverDropdown menus never clip) */}
        <div className="flex flex-1 flex-col justify-between gap-4 overflow-visible px-6 py-2">
          {errorMsg && (
            <div className="flex items-start gap-2.5 rounded-xl bg-[#FEF2F2] px-3.5 py-2.5 text-[12.5px] font-medium text-[#991B1B]">
              <WarningTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {step === 'configure' ? (
            <>
              <div className="space-y-4 overflow-visible">
              {/* 1. Export Mode Selector */}
              <div>
                <p className="typo-meta-header mb-2">Export Mode</p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => handleModeChange('complete')}
                    className={`btn-tactile rounded-xl p-3.5 text-left transition-colors ${
                      options.mode === 'complete'
                        ? 'bg-brand-soft text-brand'
                        : 'bg-[#F6F8F6] text-ink-primary hover:bg-[#EDF4EF]/70'
                    }`}
                  >
                    <p className="text-[13px] font-semibold">Export Complete Master List</p>
                    <p className="mt-0.5 text-[11.5px] text-ink-secondary">
                      All students across every level in the archive.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleModeChange('filtered')}
                    className={`btn-tactile rounded-xl p-3.5 text-left transition-colors ${
                      options.mode === 'filtered'
                        ? 'bg-brand-soft text-brand'
                        : 'bg-[#F6F8F6] text-ink-primary hover:bg-[#EDF4EF]/70'
                    }`}
                  >
                    <p className="text-[13px] font-semibold">Filtered / Custom Export</p>
                    <p className="mt-0.5 text-[11.5px] text-ink-secondary">
                      Filter by level, department, course, strand, or section.
                    </p>
                  </button>
                </div>
              </div>

              {/* 2. Dynamic Cascading Filters (when Filtered mode is active) */}
              {options.mode === 'filtered' ? (
                <div className="space-y-3 overflow-visible">
                  <p className="typo-meta-header">Academic Filters</p>
                  <div className="grid grid-cols-1 gap-3 overflow-visible sm:grid-cols-2">
                    <div
                      className={`rounded-xl bg-[#F6F8F6] px-3.5 py-2.5 ${
                        options.level === 'ALL' || options.level === 'Kinder'
                          ? 'sm:col-span-2'
                          : ''
                      }`}
                    >
                      <label className="typo-meta-header mb-1 block">Education Level</label>
                      <HoverDropdown
                        value={options.level}
                        options={levelOptions}
                        placeholder="All Levels"
                        onChange={handleLevelChange}
                      />
                    </div>

                    {/* College Filters */}
                    {options.level === 'College' && (
                      <>
                        <div className="rounded-xl bg-[#F6F8F6] px-3.5 py-2.5">
                          <label className="typo-meta-header mb-1 block">College Department</label>
                          <HoverDropdown
                            value={options.collegeDepartment}
                            options={collegeDeptOptions}
                            placeholder="All Departments"
                            onChange={handleCollegeDeptChange}
                          />
                        </div>

                        <div className="rounded-xl bg-[#F6F8F6] px-3.5 py-2.5">
                          <label className="typo-meta-header mb-1 block">Course / Program</label>
                          <HoverDropdown
                            value={options.course}
                            options={collegeCourseOptions}
                            placeholder="All Courses"
                            onChange={(val) => setOptions((prev) => ({ ...prev, course: val }))}
                          />
                        </div>

                        <div className="rounded-xl bg-[#F6F8F6] px-3.5 py-2.5">
                          <label className="typo-meta-header mb-1 block">Year Level</label>
                          <HoverDropdown
                            value={options.gradeYearLevel}
                            options={gradeYearOptions}
                            placeholder="All Year Levels"
                            onChange={handleGradeYearChange}
                          />
                        </div>
                      </>
                    )}

                    {/* Masteral Filter */}
                    {options.level === 'Masteral' && (
                      <div className="rounded-xl bg-[#F6F8F6] px-3.5 py-2.5">
                        <label className="typo-meta-header mb-1 block">Graduate Program</label>
                        <HoverDropdown
                          value={options.course}
                          options={masteralCourseOptions}
                          placeholder="All Courses"
                          onChange={(val) => setOptions((prev) => ({ ...prev, course: val }))}
                        />
                      </div>
                    )}

                    {/* Senior High Filters */}
                    {options.level === 'Senior High' && (
                      <>
                        <div className="rounded-xl bg-[#F6F8F6] px-3.5 py-2.5">
                          <label className="typo-meta-header mb-1 block">Grade Level</label>
                          <HoverDropdown
                            value={options.gradeYearLevel}
                            options={gradeYearOptions}
                            placeholder="All Grade Levels"
                            onChange={handleGradeYearChange}
                          />
                        </div>

                        <div className="rounded-xl bg-[#F6F8F6] px-3.5 py-2.5">
                          <label className="typo-meta-header mb-1 block">Strand / Track</label>
                          <HoverDropdown
                            value={options.strand}
                            options={shsStrandOptions}
                            placeholder="All Strands"
                            onChange={handleStrandChange}
                          />
                        </div>

                        <div className="rounded-xl bg-[#F6F8F6] px-3.5 py-2.5">
                          <label className="typo-meta-header mb-1 block">Section</label>
                          <HoverDropdown
                            value={options.section}
                            options={sectionOptions}
                            placeholder="All Sections"
                            onChange={(val) => setOptions((prev) => ({ ...prev, section: val }))}
                          />
                        </div>
                      </>
                    )}

                    {/* Junior High & Elementary Filters */}
                    {(options.level === 'Junior High' || options.level === 'Elementary') && (
                      <>
                        <div className="rounded-xl bg-[#F6F8F6] px-3.5 py-2.5">
                          <label className="typo-meta-header mb-1 block">Grade Level</label>
                          <HoverDropdown
                            value={options.gradeYearLevel}
                            options={gradeYearOptions}
                            placeholder="All Grade Levels"
                            onChange={handleGradeYearChange}
                          />
                        </div>

                        {(options.level === 'Junior High' || elementarySections.length > 0) && (
                          <div className="rounded-xl bg-[#F6F8F6] px-3.5 py-2.5 sm:col-span-2">
                            <label className="typo-meta-header mb-1 block">Section</label>
                            <HoverDropdown
                              value={options.section}
                              options={sectionOptions}
                              placeholder="All Sections"
                              onChange={(val) => setOptions((prev) => ({ ...prev, section: val }))}
                            />
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl bg-[#F6F8F6] px-4 py-3.5 text-[12.5px] text-ink-secondary">
                  <p className="font-semibold text-ink-primary">Complete Archive Scope</p>
                  <p className="mt-1 leading-relaxed">
                    All 6 academic divisions (Kinder through Masteral) will be included. Choose{' '}
                    <span className="font-medium text-ink-primary">Filtered / Custom Export</span>{' '}
                    above to narrow by level, department, course, strand, or section.
                  </p>
                </div>
              )}

              {/* 3. Student List Type & School Year */}
              <div className="grid grid-cols-1 gap-3 overflow-visible sm:grid-cols-2">
                <div className="rounded-xl bg-[#F6F8F6] px-3.5 py-2.5">
                  <p className="typo-meta-header mb-2">Student List Type</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleListTypeChange('all')}
                      className={`rounded-lg px-2.5 py-1.5 text-[12px] font-medium transition-colors ${
                        options.listType === 'all'
                          ? 'bg-brand text-white'
                          : 'bg-surface text-ink-secondary hover:text-ink-primary'
                      }`}
                    >
                      Whole List
                    </button>
                    <button
                      type="button"
                      onClick={() => handleListTypeChange('graduating')}
                      className={`rounded-lg px-2.5 py-1.5 text-[12px] font-medium transition-colors ${
                        options.listType === 'graduating'
                          ? 'bg-brand text-white'
                          : 'bg-surface text-ink-secondary hover:text-ink-primary'
                      }`}
                    >
                      Graduating
                    </button>
                  </div>
                </div>

                <div className="rounded-xl bg-[#F6F8F6] px-3.5 py-2.5">
                  <label className="typo-meta-header mb-1 block">School Year / Batch</label>
                  <HoverDropdown
                    value={options.schoolYear}
                    options={schoolYearOptions}
                    placeholder="All School Years"
                    onChange={(val) => setOptions((prev) => ({ ...prev, schoolYear: val }))}
                  />
                </div>
              </div>
              </div>

              {/* 4. Live Record Count Preview (anchored at bottom of body) */}
              {matchedRecords.length > 0 ? (
                <div className="flex items-center justify-between gap-3 rounded-xl bg-brand-soft px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle className="h-4.5 w-4.5 shrink-0 text-brand" />
                    <span className="text-[13px] font-medium text-ink-primary">
                      <strong className="tabular-nums font-bold text-brand">
                        {matchedRecords.length}
                      </strong>{' '}
                      {matchedRecords.length === 1 ? 'student record' : 'student records'} matched
                    </span>
                  </div>
                  <span className="hidden truncate text-[11.5px] font-medium text-brand/80 sm:inline">
                    Ready to review
                  </span>
                </div>
              ) : (
                <div className="flex items-start gap-2.5 rounded-xl bg-[#FEF2F2] px-4 py-3 text-[#991B1B]">
                  <WarningTriangle className="mt-0.5 h-4.5 w-4.5 shrink-0" />
                  <div className="text-[12.5px]">
                    <p className="font-semibold">0 student records matched</p>
                    <p className="mt-0.5 text-[#991B1B]/80">
                      Adjust your selected filters or switch to Complete Master List to export.
                    </p>
                  </div>
                </div>
              )}
            </>
          ) : (
            /* Step 2: Confirmation Summary Card */
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-[#F6F8F6] px-3.5 py-2.5">
                  <p className="typo-meta-header">Export Scope</p>
                  <p className="mt-1 text-[13.5px] font-semibold text-ink-primary">
                    {options.mode === 'complete'
                      ? 'Complete Master List'
                      : 'Filtered / Custom Export'}
                  </p>
                </div>

                <div className="rounded-xl bg-[#F6F8F6] px-3.5 py-2.5">
                  <p className="typo-meta-header">Student List Type</p>
                  <p className="mt-1 text-[13.5px] font-semibold text-ink-primary">
                    {options.listType === 'graduating'
                      ? 'Candidates for Graduation'
                      : 'Whole Student List'}
                  </p>
                </div>

                <div className="rounded-xl bg-[#F6F8F6] px-3.5 py-2.5">
                  <p className="typo-meta-header">Education Level</p>
                  <p className="mt-1 text-[13px] font-medium text-ink-primary">
                    {options.mode === 'complete' || options.level === 'ALL'
                      ? 'All Levels (Kinder – Masteral)'
                      : options.level}
                  </p>
                </div>

                <div className="rounded-xl bg-[#F6F8F6] px-3.5 py-2.5">
                  <p className="typo-meta-header">School Year / Batch</p>
                  <p className="tabular-nums mt-1 text-[13px] font-medium text-ink-primary">
                    {options.schoolYear === 'ALL'
                      ? 'All School Years'
                      : options.schoolYear === 'IN_PROGRESS'
                        ? 'In Progress'
                        : `SY ${options.schoolYear}`}
                  </p>
                </div>

                {options.mode === 'filtered' && options.level === 'College' && (
                  <>
                    <div className="rounded-xl bg-[#F6F8F6] px-3.5 py-2.5">
                      <p className="typo-meta-header">College Department</p>
                      <p className="mt-1 text-[13px] font-medium text-ink-primary">
                        {options.collegeDepartment === 'ALL'
                          ? 'All Departments'
                          : options.collegeDepartment}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#F6F8F6] px-3.5 py-2.5">
                      <p className="typo-meta-header">Course &amp; Year Level</p>
                      <p className="mt-1 text-[13px] font-medium text-ink-primary">
                        {options.course === 'ALL' ? 'All Courses' : options.course}
                        {options.gradeYearLevel !== 'ALL' ? ` • ${options.gradeYearLevel}` : ''}
                      </p>
                    </div>
                  </>
                )}

                {options.mode === 'filtered' && options.level === 'Senior High' && (
                  <>
                    <div className="rounded-xl bg-[#F6F8F6] px-3.5 py-2.5">
                      <p className="typo-meta-header">Grade Level &amp; Strand</p>
                      <p className="mt-1 text-[13px] font-medium text-ink-primary">
                        {options.gradeYearLevel === 'ALL' ? 'All Grades' : options.gradeYearLevel}
                        {' • '}
                        {options.strand === 'ALL' ? 'All Strands' : options.strand}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#F6F8F6] px-3.5 py-2.5">
                      <p className="typo-meta-header">Section</p>
                      <p className="mt-1 text-[13px] font-medium text-ink-primary">
                        {options.section === 'ALL'
                          ? 'All Sections'
                          : options.strand !== 'ALL'
                            ? `${options.strand} - ${options.section}`
                            : `Section ${options.section}`}
                      </p>
                    </div>
                  </>
                )}

                {options.mode === 'filtered' &&
                  (options.level === 'Junior High' || options.level === 'Elementary') && (
                    <div className="rounded-xl bg-[#F6F8F6] px-3.5 py-2.5 sm:col-span-2">
                      <p className="typo-meta-header">Grade Level &amp; Section</p>
                      <p className="mt-1 text-[13px] font-medium text-ink-primary">
                        {options.gradeYearLevel === 'ALL'
                          ? 'All Grades'
                          : options.gradeYearLevel}
                        {' • '}
                        {options.section === 'ALL'
                          ? 'All Sections'
                          : options.level === 'Junior High'
                            ? `Section ${options.section}`
                            : options.section}
                      </p>
                    </div>
                  )}

                {options.mode === 'filtered' && options.level === 'Masteral' && (
                  <div className="rounded-xl bg-[#F6F8F6] px-3.5 py-2.5 sm:col-span-2">
                    <p className="typo-meta-header">Graduate Program</p>
                    <p className="mt-1 text-[13px] font-medium text-ink-primary">
                      {options.course === 'ALL' ? 'All Programs' : options.course}
                    </p>
                  </div>
                )}

                <div className="rounded-xl bg-brand-soft px-3.5 py-2.5">
                  <p className="typo-meta-header text-brand">Total Records to Export</p>
                  <p className="tabular-nums mt-1 text-[18px] font-bold text-brand">
                    {matchedRecords.length}
                  </p>
                </div>

                <div className="rounded-xl bg-[#F6F8F6] px-3.5 py-2.5">
                  <p className="typo-meta-header">Filename Preview</p>
                  <p className="mt-1 break-all font-mono text-[12px] font-medium text-ink-primary">
                    {previewFilename}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

          {/* Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 px-6 py-4">
          {step === 'confirm' ? (
            <UiButton
              variant="secondary"
              size="md"
              disabled={isExporting}
              onClick={() => setStep('configure')}
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Filters</span>
            </UiButton>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2.5">
            <UiButton
              variant="secondary"
              size="md"
              disabled={isExporting}
              onClick={onClose}
            >
              Cancel
            </UiButton>

            {step === 'configure' ? (
              <UiButton
                variant="primary"
                size="md"
                disabled={!canProceed}
                onClick={() => setStep('confirm')}
              >
                <span>Continue to Confirmation</span>
              </UiButton>
            ) : (
              <UiButton
                variant="primary"
                size="md"
                disabled={isExporting || !canProceed}
                onClick={handleConfirmClick}
              >
                {isExporting ? (
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                <span>{isExporting ? 'Generating CSV...' : 'Confirm & Export CSV'}</span>
              </UiButton>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
