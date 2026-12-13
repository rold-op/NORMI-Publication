import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle, Download, GraduationCap, Refresh, Xmark } from 'iconoir-react';
import {
  getAvailableCourses,
  getAvailableStrands,
  isVerifiedAlumniArchiveRecord,
  type Department,
  type StudentWithRecordsDTO,
} from '@api/contracts/students.contract';
import { HoverDropdown } from '../common/HoverDropdown';
import { SearchInputWithRecents } from '../common/SearchInputWithRecents';
import { UiButton } from '../common/UiButton';
import {
  AlumniExportModal,
  type AlumniFilterState,
  type VerifiedAlumniEntry,
} from './AlumniExportModal';

interface AlumniArchiveViewProps {
  students: StudentWithRecordsDTO[];
  onExportToast: (message: string) => void;
}

const DEPARTMENT_FILTER_OPTIONS = [
  { value: 'ALL', label: 'All Departments' },
  { value: 'Elementary', label: 'Elementary' },
  { value: 'Junior High', label: 'Junior High School' },
  { value: 'Senior High', label: 'Senior High School' },
  { value: 'College', label: 'College' },
] as const;

const DEFAULT_ALUMNI_FILTERS: AlumniFilterState = {
  search: '',
  department: 'ALL',
  schoolYear: 'ALL',
  strand: 'ALL',
  course: 'ALL',
};

function formatDepartmentDisplay(dept: Department): string {
  if (dept === 'Junior High') return 'Junior High School';
  if (dept === 'Senior High') return 'Senior High School';
  return dept;
}

function extractYearGraduated(schoolYear: string | null): string {
  if (!schoolYear) return '';
  const match = schoolYear.match(/^(\d{4})-(\d{4})$/);
  return match ? match[2] : schoolYear;
}

function formatVerifiedDate(iso: string | null | undefined): string {
  if (!iso) return 'Verified';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Verified';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function AlumniArchiveView({ students, onExportToast }: AlumniArchiveViewProps) {
  const [filters, setFilters] = useState<AlumniFilterState>(DEFAULT_ALUMNI_FILTERS);
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedAlumni, setSelectedAlumni] = useState<VerifiedAlumniEntry | null>(null);
  const [exportModalOpen, setExportModalOpen] = useState(false);

  // Real-time debounced search (300ms)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(filters.search.trim().toLowerCase());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [filters.search]);

  // Strict Data Gating: ONLY records with is_verified === true AND non-empty portrait photo_url
  const verifiedEntries = useMemo<VerifiedAlumniEntry[]>(() => {
    const entries: VerifiedAlumniEntry[] = [];
    for (const student of students) {
      for (const record of student.records) {
        if (!isVerifiedAlumniArchiveRecord(record)) continue;
        const fullName = [student.first_name, student.middle_initial, student.last_name]
          .filter(Boolean)
          .join(' ')
          .trim();
        const strand =
          record.department === 'Senior High' ? (record.course_or_strand ?? '').trim() : '';
        const course =
          record.department === 'College' ? (record.course_or_strand ?? '').trim() : '';
        entries.push({
          student,
          record,
          fullName,
          strand,
          course,
          yearGraduated: extractYearGraduated(record.school_year_graduated),
          verifiedDateLabel: formatVerifiedDate(record.verified_at),
        });
      }
    }
    return entries.sort((a, b) => {
      const syDiff = (b.record.school_year_graduated ?? '').localeCompare(
        a.record.school_year_graduated ?? ''
      );
      if (syDiff !== 0) return syDiff;
      return a.student.last_name.localeCompare(b.student.last_name);
    });
  }, [students]);

  // Dynamic dropdown options
  const schoolYearOptions = useMemo(() => {
    const years = Array.from(
      new Set(
        verifiedEntries
          .map((e) => e.record.school_year_graduated)
          .filter((sy): sy is string => Boolean(sy && sy.trim()))
      )
    ).sort((a, b) => b.localeCompare(a));
    return [
      { value: 'ALL', label: 'All School Years' },
      ...years.map((sy) => ({ value: sy, label: `SY ${sy}` })),
    ];
  }, [verifiedEntries]);

  const strandOptions = useMemo(() => {
    const dynamicStrands = verifiedEntries.map((e) => e.strand).filter(Boolean);
    const merged = Array.from(new Set([...getAvailableStrands(), ...dynamicStrands])).sort((a, b) =>
      a.localeCompare(b)
    );
    return [{ value: 'ALL', label: 'All Strands' }, ...merged.map((s) => ({ value: s, label: s }))];
  }, [verifiedEntries]);

  const courseOptions = useMemo(() => {
    const dynamicCourses = verifiedEntries.map((e) => e.course).filter(Boolean);
    const merged = Array.from(
      new Set([...getAvailableCourses('College'), ...dynamicCourses])
    ).sort((a, b) => a.localeCompare(b));
    return [{ value: 'ALL', label: 'All Courses' }, ...merged.map((c) => ({ value: c, label: c }))];
  }, [verifiedEntries]);

  const strandDisabled = filters.department !== 'ALL' && filters.department !== 'Senior High';
  const courseDisabled = filters.department !== 'ALL' && filters.department !== 'College';

  const handleDepartmentChange = useCallback((nextVal: string) => {
    const nextDept = nextVal as AlumniFilterState['department'];
    setFilters((prev) => ({
      ...prev,
      department: nextDept,
      strand: nextDept !== 'ALL' && nextDept !== 'Senior High' ? 'ALL' : prev.strand,
      course: nextDept !== 'ALL' && nextDept !== 'College' ? 'ALL' : prev.course,
    }));
  }, []);

  const handleSelectAlumni = useCallback((entry: VerifiedAlumniEntry) => {
    setSelectedAlumni(entry);
  }, []);

  const hasActiveFilters =
    filters.search.trim().length > 0 ||
    filters.department !== 'ALL' ||
    filters.schoolYear !== 'ALL' ||
    filters.strand !== 'ALL' ||
    filters.course !== 'ALL';

  // Simultaneous AND filtering
  const filteredEntries = useMemo(() => {
    return verifiedEntries.filter((entry) => {
      if (debouncedSearch) {
        const haystack =
          `${entry.fullName} ${entry.student.last_name}, ${entry.student.first_name} ${entry.course} ${entry.strand} ${entry.record.department_student_id}`.toLowerCase();
        if (!haystack.includes(debouncedSearch)) return false;
      }
      if (filters.department !== 'ALL' && entry.record.department !== filters.department) {
        return false;
      }
      if (
        filters.schoolYear !== 'ALL' &&
        (entry.record.school_year_graduated ?? '') !== filters.schoolYear
      ) {
        return false;
      }
      if (!strandDisabled && filters.strand !== 'ALL' && entry.strand !== filters.strand) {
        return false;
      }
      if (!courseDisabled && filters.course !== 'ALL' && entry.course !== filters.course) {
        return false;
      }
      return true;
    });
  }, [verifiedEntries, debouncedSearch, filters, strandDisabled, courseDisabled]);

  return (
    <section id="view-alumni-archive" className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="typo-page-title">Alumni Archive</h2>
            <span className="tabular-nums inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-[12px] font-semibold text-brand">
              <CheckCircle className="h-3.5 w-3.5" />
              <span>
                {filteredEntries.length.toLocaleString()} Verified{' '}
                {filteredEntries.length === 1 ? 'Graduate' : 'Graduates'}
              </span>
            </span>
          </div>
          <p className="mt-1 text-[13.5px] text-ink-secondary">
            Official verified graduate directory across Elementary, Junior High School, Senior High
            School, and College.
          </p>
        </div>

        <UiButton variant="primary" size="md" onClick={() => setExportModalOpen(true)}>
          <Download className="h-4 w-4" />
          <span>Export</span>
        </UiButton>
      </div>

      {/* Unified Horizontal Search & Dropdown Filter Toolbar */}
      <div className="card-archival p-4 overflow-visible">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-12">
          <SearchInputWithRecents
            storageKey="alumni-archive"
            value={filters.search}
            onChange={(val) => setFilters((prev) => ({ ...prev, search: val }))}
            placeholder="Search full name or course / program..."
            className="xl:col-span-4"
          />

          <div className="xl:col-span-2">
            <HoverDropdown
              value={filters.department}
              options={DEPARTMENT_FILTER_OPTIONS}
              placeholder="All Departments"
              onChange={handleDepartmentChange}
            />
          </div>

          <div className="xl:col-span-2">
            <HoverDropdown
              value={filters.schoolYear}
              options={schoolYearOptions}
              placeholder="All School Years"
              onChange={(val) => setFilters((prev) => ({ ...prev, schoolYear: val }))}
            />
          </div>

          <div className="xl:col-span-2">
            <HoverDropdown
              value={filters.strand}
              options={strandOptions}
              placeholder="All Strands"
              disabled={strandDisabled}
              onChange={(val) => setFilters((prev) => ({ ...prev, strand: val }))}
            />
          </div>

          <div className="xl:col-span-2">
            <HoverDropdown
              value={filters.course}
              options={courseOptions}
              placeholder="All Courses"
              disabled={courseDisabled}
              onChange={(val) => setFilters((prev) => ({ ...prev, course: val }))}
            />
          </div>
        </div>

        {hasActiveFilters && (
          <div className="mt-3 flex items-center justify-between text-[12px] text-ink-secondary">
            <span className="tabular-nums">
              Showing <strong className="text-ink-primary">{filteredEntries.length}</strong> of{' '}
              <strong className="text-ink-primary">{verifiedEntries.length}</strong> verified
              archived alumni
            </span>
            <UiButton
              variant="subtle"
              size="sm"
              onClick={() => setFilters(DEFAULT_ALUMNI_FILTERS)}
            >
              <Refresh className="h-3.5 w-3.5" />
              <span>Reset</span>
            </UiButton>
          </div>
        )}
      </div>

      {/* Responsive Verified Alumni Card Grid */}
      {filteredEntries.length === 0 ? (
        <div className="card-archival flex flex-col items-center justify-center px-6 py-16 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand">
            <GraduationCap className="h-7 w-7" />
          </span>
          <h3 className="mt-4 text-[16px] font-bold text-ink-primary">
            {verifiedEntries.length === 0
              ? 'No verified alumni in the archive yet'
              : 'No verified alumni found matching your selected filters'}
          </h3>
          <p className="mt-1.5 max-w-md text-[13px] leading-relaxed text-ink-secondary">
            {verifiedEntries.length === 0
              ? 'Graduates appear here automatically once their graduating portrait is uploaded and their profile is verified in the Student Directory.'
              : 'Try adjusting your search query or resetting one of the active department, school year, strand, or course filters.'}
          </p>
          {hasActiveFilters && (
            <div className="mt-4">
              <UiButton
                variant="secondary"
                size="md"
                onClick={() => setFilters(DEFAULT_ALUMNI_FILTERS)}
              >
                <Refresh className="h-4 w-4" />
                <span>Reset Filters</span>
              </UiButton>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredEntries.map((entry) => (
            <AlumniPortraitCard
              key={entry.record.id}
              entry={entry}
              onSelect={handleSelectAlumni}
            />
          ))}
        </div>
      )}

      {/* Verified Graduate Detail Modal */}
      {selectedAlumni && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="verified-alumni-detail-title"
        >
          <div
            className="fixed inset-0 bg-ink-primary/45"
            onClick={() => setSelectedAlumni(null)}
          />
          <div className="relative z-10 w-full max-w-2xl overflow-hidden rounded-2xl bg-[#FFFFFF] shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4">
              <div>
                <p className="typo-meta-header">Verified Alumni Profile</p>
                <h3 id="verified-alumni-detail-title" className="typo-card-heading mt-0.5">
                  {selectedAlumni.fullName}
                </h3>
              </div>
              <UiButton
                variant="subtle"
                size="icon"
                onClick={() => setSelectedAlumni(null)}
                aria-label="Close graduate detail modal"
              >
                <Xmark className="h-4 w-4" />
              </UiButton>
            </div>

            <div className="flex flex-col gap-5 px-6 pb-6 sm:flex-row">
              <div className="h-52 w-44 shrink-0 overflow-hidden rounded-2xl bg-[#EDF4EF]">
                <img
                  src={selectedAlumni.record.photo_url ?? ''}
                  alt={selectedAlumni.fullName}
                  className="pointer-events-none h-full w-full select-none object-cover"
                />
              </div>

              <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-[#EDF4EF] px-3.5 py-2.5">
                  <p className="typo-meta-header">Student ID</p>
                  <p className="tabular-nums mt-1 text-[13.5px] font-semibold text-ink-primary">
                    {selectedAlumni.record.department_student_id}
                  </p>
                </div>

                <div className="rounded-xl bg-[#EDF4EF] px-3.5 py-2.5">
                  <p className="typo-meta-header">Department</p>
                  <p className="mt-1 text-[13.5px] font-semibold text-ink-primary">
                    {formatDepartmentDisplay(selectedAlumni.record.department)}
                  </p>
                </div>

                <div className="rounded-xl bg-[#EDF4EF] px-3.5 py-2.5">
                  <p className="typo-meta-header">School Year Graduated</p>
                  <p className="tabular-nums mt-1 text-[13.5px] font-semibold text-ink-primary">
                    {selectedAlumni.record.school_year_graduated
                      ? `SY ${selectedAlumni.record.school_year_graduated}`
                      : '—'}
                  </p>
                </div>

                <div className="rounded-xl bg-[#EDF4EF] px-3.5 py-2.5">
                  <p className="typo-meta-header">Verification Status</p>
                  <p className="mt-1 inline-flex items-center gap-1 text-[13px] font-semibold text-brand">
                    <CheckCircle className="h-3.5 w-3.5" />
                    <span>{selectedAlumni.verifiedDateLabel}</span>
                  </p>
                </div>

                {(selectedAlumni.course || selectedAlumni.strand) && (
                  <div className="rounded-xl bg-[#EDF4EF] px-3.5 py-2.5 sm:col-span-2">
                    <p className="typo-meta-header">
                      {selectedAlumni.record.department === 'Senior High'
                        ? 'Senior High Strand'
                        : 'Course / Degree Program'}
                    </p>
                    <p className="mt-1 text-[13.5px] font-semibold text-ink-primary">
                      {selectedAlumni.course || selectedAlumni.strand}
                    </p>
                  </div>
                )}

                <div className="rounded-xl bg-[#EDF4EF] px-3.5 py-2.5 sm:col-span-2">
                  <p className="typo-meta-header">Residential Address</p>
                  <p className="mt-1 text-[13px] font-medium text-ink-primary">
                    {selectedAlumni.student.address || '—'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Pre-Export Selection Modal */}
      <AlumniExportModal
        open={exportModalOpen}
        verifiedEntries={verifiedEntries}
        initialFilters={filters}
        schoolYearOptions={schoolYearOptions}
        strandOptions={strandOptions}
        courseOptions={courseOptions}
        onClose={() => setExportModalOpen(false)}
        onExportComplete={onExportToast}
      />
    </section>
  );
}

interface AlumniPortraitCardProps {
  entry: VerifiedAlumniEntry;
  onSelect: (entry: VerifiedAlumniEntry) => void;
}

const AlumniPortraitCard = memo(function AlumniPortraitCard({
  entry,
  onSelect,
}: AlumniPortraitCardProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect(entry)}
      aria-label={`${entry.fullName} — ${entry.record.school_year_graduated ? `SY ${entry.record.school_year_graduated}` : formatDepartmentDisplay(entry.record.department)}`}
      className="group relative aspect-[3/4] w-full overflow-hidden rounded-2xl bg-[#FFFFFF] p-3.5 text-left shadow-[0_4px_20px_-6px_rgba(20,31,24,0.10)] transition-shadow duration-300 hover:shadow-[0_14px_34px_-10px_rgba(20,31,24,0.22)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
    >
      {/* Padded, centered, non-stretched portrait container (Photo-only resting state) */}
      <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-xl bg-[#F4F8F5]">
        <img
          src={entry.record.photo_url ?? ''}
          alt={entry.fullName}
          loading="lazy"
          decoding="async"
          className="pointer-events-none max-h-full max-w-full select-none object-contain"
        />
      </div>

      {/* Bottom Slide-Up Hover Drawer (solid NORMI forest-green theme, gentle 150ms hover-in delay, instant hover-out) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex min-h-[25%] translate-y-[102%] flex-col justify-center bg-[#17582D] px-4 py-3 text-white transition-transform duration-300 delay-0 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] group-hover:translate-y-0 group-hover:delay-150 group-focus-visible:translate-y-0 group-focus-visible:delay-150">
        <h3 className="truncate text-[14.5px] font-bold leading-snug tracking-[-0.015em] text-white">
          {entry.fullName}
        </h3>
        <p className="tabular-nums mt-0.5 truncate text-[12px] font-semibold text-[#F5C14A]">
          {entry.record.school_year_graduated
            ? `Batch SY ${entry.record.school_year_graduated}`
            : formatDepartmentDisplay(entry.record.department)}
          {' • '}
          {formatDepartmentDisplay(entry.record.department)}
        </p>
        {(entry.course || entry.strand) && (
          <p className="mt-0.5 truncate text-[12px] font-medium text-white/85">
            {entry.course || entry.strand}
          </p>
        )}
      </div>
    </button>
  );
});
