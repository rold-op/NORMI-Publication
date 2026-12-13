import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  BookStack,
  CheckCircle,
  Download,
  JournalPage,
  Refresh,
  Search,
  User,
  Wifi,
  Xmark,
} from 'iconoir-react';
import type { ClaimingLogDTO, CreateClaimPayload } from '@api/contracts/claiming.contract';
import type { AcademicRecordDTO, StudentWithRecordsDTO } from '@api/contracts/students.contract';
import { HoverDropdown } from '../common/HoverDropdown';
import { SearchInputWithRecents } from '../common/SearchInputWithRecents';
import { UiButton } from '../common/UiButton';
import { ClaimApprovalModal, type ClaimApprovalTarget } from './ClaimApprovalModal';
import { ClaimExportModal } from './ClaimExportModal';

interface ClaimingViewProps {
  students: StudentWithRecordsDTO[];
  claimingLogs: ClaimingLogDTO[];
  actorName: string;
  actorStaffId: string | null;
  onApproveClaim: (payload: CreateClaimPayload) => Promise<void>;
  onBindRfid: (studentId: string, rfidUid: string) => Promise<void>;
  onInfoToast: (title: string, message: string) => void;
  onErrorToast: (title: string, message: string) => void;
}

const LOG_ITEM_OPTIONS = [
  { value: 'ALL', label: 'All Items' },
  { value: 'yearbook', label: 'Yearbook Only' },
  { value: 'school_papers', label: 'School Papers Only' },
] as const;

const LOG_DEPARTMENT_OPTIONS = [
  { value: 'ALL', label: 'All Departments' },
  { value: 'Elementary', label: 'Elementary' },
  { value: 'Junior High', label: 'Junior High School' },
  { value: 'Senior High', label: 'Senior High School' },
  { value: 'College', label: 'College' },
] as const;

function formatLogDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getLatestRecord(student: StudentWithRecordsDTO): AcademicRecordDTO | null {
  if (!student.records || student.records.length === 0) return null;
  return student.records[student.records.length - 1] ?? null;
}

export function ClaimingView({
  students,
  claimingLogs,
  actorName,
  actorStaffId,
  onApproveClaim,
  onBindRfid,
  onInfoToast,
  onErrorToast,
}: ClaimingViewProps) {
  const [manualQuery, setManualQuery] = useState('');
  const [debouncedManualQuery, setDebouncedManualQuery] = useState('');
  const [manualDropdownOpen, setManualDropdownOpen] = useState(false);
  const [manualActiveIndex, setManualActiveIndex] = useState(-1);
  const [lastScannedUid, setLastScannedUid] = useState<string | null>(null);
  const [isRfidArmed, setIsRfidArmed] = useState(true);
  const [approvalTarget, setApprovalTarget] = useState<ClaimApprovalTarget | null>(null);
  const [exportModalOpen, setExportModalOpen] = useState(false);

  // Claiming logs filters
  const [logSearch, setLogSearch] = useState('');
  const [logItemFilter, setLogItemFilter] = useState('ALL');
  const [logDeptFilter, setLogDeptFilter] = useState('ALL');
  const [logSyFilter, setLogSyFilter] = useState('ALL');

  const manualBoxRef = useRef<HTMLDivElement>(null);
  const logsScrollRef = useRef<HTMLDivElement>(null);
  const rfidBufferRef = useRef('');
  const rfidLastKeyTimeRef = useRef(0);

  // 300ms debounce on manual lookup query to avoid scanning 5,000 students per keystroke
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedManualQuery(manualQuery);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [manualQuery]);

  // Lookup student by RFID UID (or fallback Student ID match if RFID tag stores Student ID)
  const handleRfidScan = useCallback(
    (rawUid: string) => {
      const cleaned = rawUid.trim();
      if (!cleaned) return;
      setLastScannedUid(cleaned);

      const lower = cleaned.toLowerCase();
      let matchedStudent: StudentWithRecordsDTO | null = null;
      let matchedRecord: AcademicRecordDTO | null = null;

      for (const st of students) {
        if (st.rfid_uid && st.rfid_uid.trim().toLowerCase() === lower) {
          matchedStudent = st;
          matchedRecord = getLatestRecord(st);
          break;
        }
        const recMatch = st.records.find(
          (rec) => rec.department_student_id.trim().toLowerCase() === lower
        );
        if (recMatch) {
          matchedStudent = st;
          matchedRecord = recMatch;
          break;
        }
      }

      if (!matchedStudent || !matchedRecord) {
        onErrorToast(
          'Unregistered RFID Card',
          'Unregistered RFID card. Please search student by name.'
        );
        return;
      }

      setApprovalTarget({
        student: matchedStudent,
        record: matchedRecord,
        verificationMethod: 'rfid_tap',
      });
    },
    [students, onErrorToast]
  );

  // Track whether RFID listener is actively armed (only inside Claiming & Release when no input/modal is active)
  useEffect(() => {
    const syncArmedState = () => {
      const activeTag = (document.activeElement?.tagName ?? '').toLowerCase();
      const isTextFocused =
        activeTag === 'input' ||
        activeTag === 'textarea' ||
        activeTag === 'select' ||
        (document.activeElement as HTMLElement | null)?.isContentEditable === true;
      setIsRfidArmed(!approvalTarget && !exportModalOpen && !isTextFocused);
    };

    syncArmedState();
    document.addEventListener('focusin', syncArmedState);
    document.addEventListener('focusout', syncArmedState);
    return () => {
      document.removeEventListener('focusin', syncArmedState);
      document.removeEventListener('focusout', syncArmedState);
    };
  }, [approvalTarget, exportModalOpen]);

  // Global USB/HID Keyboard-Wedge RFID Reader Listener (mounted ONLY while inside Claiming & Release)
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (approvalTarget || exportModalOpen) return;

      const activeTag = (document.activeElement?.tagName ?? '').toLowerCase();
      const isTextFocused =
        activeTag === 'input' ||
        activeTag === 'textarea' ||
        activeTag === 'select' ||
        (document.activeElement as HTMLElement | null)?.isContentEditable === true;

      if (isTextFocused) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const now = Date.now();
      // Reset buffer if pause between keystrokes exceeds typical HID reader burst
      if (now - rfidLastKeyTimeRef.current > 250) {
        rfidBufferRef.current = '';
      }
      rfidLastKeyTimeRef.current = now;

      if (e.key === 'Enter') {
        const scanned = rfidBufferRef.current.trim();
        rfidBufferRef.current = '';
        if (scanned.length >= 3) {
          e.preventDefault();
          handleRfidScan(scanned);
        }
        return;
      }

      if (e.key.length === 1) {
        rfidBufferRef.current += e.key;
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => {
      rfidBufferRef.current = '';
      window.removeEventListener('keydown', handleGlobalKeyDown);
    };
  }, [approvalTarget, exportModalOpen, handleRfidScan]);

  // Close manual search dropdown on outside click
  useEffect(() => {
    if (!manualDropdownOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (manualBoxRef.current && !manualBoxRef.current.contains(e.target as Node)) {
        setManualDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [manualDropdownOpen]);

  // Manual student search matches (top 8 for crisp, fast lookup — debounced 300ms)
  const manualMatches = useMemo(() => {
    const q = debouncedManualQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const results: Array<{ student: StudentWithRecordsDTO; record: AcademicRecordDTO; fullName: string }> = [];
    for (const student of students) {
      const fullName = [student.first_name, student.middle_initial, student.last_name]
        .filter(Boolean)
        .join(' ')
        .trim();
      const revName = `${student.last_name}, ${student.first_name}`.toLowerCase();
      for (const record of student.records) {
        const hay =
          `${fullName} ${revName} ${record.department_student_id} ${student.rfid_uid ?? ''}`.toLowerCase();
        if (hay.includes(q)) {
          results.push({ student, record, fullName });
          if (results.length >= 8) return results;
        }
      }
    }
    return results;
  }, [students, debouncedManualQuery]);

  // Live Summary Counters
  const summaryStats = useMemo(() => {
    const allRecords = students.flatMap((st) => st.records);
    const claimedYearbooks = allRecords.filter((r) => Boolean(r.yearbook_claimed)).length;
    const claimedPapers = allRecords.filter((r) => Boolean(r.school_papers_claimed)).length;
    const pendingUnclaimed = allRecords.filter(
      (r) => !r.yearbook_claimed || !r.school_papers_claimed
    ).length;
    return { claimedYearbooks, claimedPapers, pendingUnclaimed };
  }, [students]);

  // Dynamic School Year options for logs filter & export modal
  const logSchoolYearOptions = useMemo(() => {
    const years = Array.from(
      new Set(
        claimingLogs
          .map((l) => l.school_year)
          .filter((sy): sy is string => Boolean(sy && sy.trim()))
      )
    ).sort((a, b) => b.localeCompare(a));
    return [
      { value: 'ALL', label: 'All School Years' },
      ...years.map((sy) => ({ value: sy, label: `SY ${sy}` })),
    ];
  }, [claimingLogs]);

  // Filtered Claiming Logs
  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return claimingLogs.filter((log) => {
      if (q) {
        const hay =
          `${log.student_full_name} ${log.institutional_student_id} ${log.approved_by_name} ${log.course_or_strand ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (logItemFilter === 'yearbook' && log.item_type !== 'yearbook' && log.item_type !== 'both') {
        return false;
      }
      if (
        logItemFilter === 'school_papers' &&
        log.item_type !== 'school_papers' &&
        log.item_type !== 'both'
      ) {
        return false;
      }
      if (logDeptFilter !== 'ALL' && log.department !== logDeptFilter) return false;
      if (logSyFilter !== 'ALL' && (log.school_year ?? '') !== logSyFilter) return false;
      return true;
    });
  }, [claimingLogs, logSearch, logItemFilter, logDeptFilter, logSyFilter]);

  const hasActiveLogFilters =
    logSearch.trim().length > 0 ||
    logItemFilter !== 'ALL' ||
    logDeptFilter !== 'ALL' ||
    logSyFilter !== 'ALL';

  // Virtualize Claiming Logs table whenever > 50 rows are displayed
  const shouldVirtualizeLogs = filteredLogs.length > 50;
  const logVirtualizer = useVirtualizer({
    count: shouldVirtualizeLogs ? filteredLogs.length : 0,
    getScrollElement: () => logsScrollRef.current,
    estimateSize: () => 62,
    overscan: 8,
  });
  const virtualLogItems = shouldVirtualizeLogs ? logVirtualizer.getVirtualItems() : [];
  const logPaddingTop = virtualLogItems.length > 0 ? virtualLogItems[0].start : 0;
  const logPaddingBottom =
    virtualLogItems.length > 0
      ? logVirtualizer.getTotalSize() - virtualLogItems[virtualLogItems.length - 1].end
      : 0;

  const handleManualSelect = useCallback(
    (student: StudentWithRecordsDTO, record: AcademicRecordDTO) => {
      setManualDropdownOpen(false);
      setManualActiveIndex(-1);
      setManualQuery('');
      setDebouncedManualQuery('');
      setApprovalTarget({
        student,
        record,
        verificationMethod: 'manual_search',
      });
    },
    []
  );

  const handleCloseApprovalModal = () => {
    setApprovalTarget(null);
    // Return focus to document body so the global RFID listener is immediately ready
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  return (
    <section id="view-claiming" className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="typo-page-title">Claiming &amp; Release</h2>
          <p className="mt-1 text-[13.5px] text-ink-secondary">
            Track physical release of Yearbooks and School Papers via RFID card tap or manual
            student lookup with staff approval.
          </p>
        </div>

        <UiButton variant="primary" size="md" onClick={() => setExportModalOpen(true)}>
          <Download className="h-4 w-4" />
          <span>Export Claim Logs</span>
        </UiButton>
      </div>

      {/* 3 Live Summary Counter Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="card-archival p-4">
          <div className="flex items-center justify-between">
            <p className="typo-meta-header">Total Claimed Yearbooks</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-soft text-brand">
              <BookStack className="h-4 w-4" />
            </span>
          </div>
          <p className="tabular-nums mt-2 text-[26px] font-bold leading-none tracking-[-0.03em] text-brand">
            {summaryStats.claimedYearbooks.toLocaleString()}
          </p>
          <p className="mt-2 text-[12px] text-ink-secondary">Verified physical releases</p>
        </div>

        <div className="card-archival p-4">
          <div className="flex items-center justify-between">
            <p className="typo-meta-header">Total Claimed School Papers</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-soft text-brand">
              <JournalPage className="h-4 w-4" />
            </span>
          </div>
          <p className="tabular-nums mt-2 text-[26px] font-bold leading-none tracking-[-0.03em] text-brand">
            {summaryStats.claimedPapers.toLocaleString()}
          </p>
          <p className="mt-2 text-[12px] text-ink-secondary">Campus periodical issues released</p>
        </div>

        <div className="card-archival p-4">
          <div className="flex items-center justify-between">
            <p className="typo-meta-header">Pending / Unclaimed</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gold-soft text-gold-ink">
              <CheckCircle className="h-4 w-4" />
            </span>
          </div>
          <p className="tabular-nums mt-2 text-[26px] font-bold leading-none tracking-[-0.03em] text-gold-ink">
            {summaryStats.pendingUnclaimed.toLocaleString()}
          </p>
          <p className="mt-2 text-[12px] text-ink-secondary">Records with unclaimed item(s)</p>
        </div>
      </div>

      {/* Claiming Input Bar: Auto-Focused RFID Listener + Manual Fallback Search */}
      <div className="card-archival p-4 overflow-visible">
        <div className="grid grid-cols-1 items-center gap-3 lg:grid-cols-12">
          {/* RFID Reader Status Pill (active ONLY inside Claiming & Release) */}
          <button
            type="button"
            onClick={() => {
              if (document.activeElement instanceof HTMLElement) {
                document.activeElement.blur();
              }
              setManualDropdownOpen(false);
              setIsRfidArmed(true);
            }}
            className="flex items-center justify-between gap-3 rounded-xl bg-[#EDF4EF] px-4 py-2.5 text-left transition-colors hover:bg-[#E2EFE6] lg:col-span-5"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white transition-colors ${
                  isRfidArmed ? 'bg-brand' : 'bg-ink-secondary/60'
                }`}
              >
                <Wifi className="h-4 w-4" />
                {isRfidArmed && (
                  <>
                    <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 animate-ping rounded-full bg-[#22C55E]" />
                    <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-[#16A34A]" />
                  </>
                )}
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-bold text-ink-primary">
                  {isRfidArmed ? 'Ready to Scan RFID...' : 'RFID Paused (Click to Resume)'}
                </p>
                <p className="truncate text-[11.5px] text-ink-secondary">
                  {isRfidArmed
                    ? lastScannedUid
                      ? `Last scan: ${lastScannedUid}`
                      : 'Active only in Claiming & Release'
                    : 'Paused while typing in a search box'}
                </p>
              </div>
            </div>
            <span
              className={`shrink-0 rounded-full bg-[#FFFFFF] px-2.5 py-1 text-[10.5px] font-semibold ${
                isRfidArmed ? 'text-brand' : 'text-ink-secondary'
              }`}
            >
              {isRfidArmed ? 'HID Active' : 'Paused'}
            </span>
          </button>

          {/* Fallback Manual Name / Student ID Search */}
          <div ref={manualBoxRef} className="relative lg:col-span-7">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary" />
            <input
              type="text"
              role="combobox"
              aria-expanded={manualDropdownOpen && manualMatches.length > 0}
              aria-autocomplete="list"
              value={manualQuery}
              onFocus={() => setManualDropdownOpen(true)}
              onChange={(e) => {
                setManualQuery(e.target.value);
                setManualDropdownOpen(true);
                setManualActiveIndex(-1);
              }}
              onKeyDown={(e) => {
                if (!manualDropdownOpen || manualMatches.length === 0) return;
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setManualActiveIndex((prev) => (prev + 1) % manualMatches.length);
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setManualActiveIndex((prev) =>
                    prev <= 0 ? manualMatches.length - 1 : prev - 1
                  );
                } else if (e.key === 'Enter' && manualActiveIndex >= 0) {
                  e.preventDefault();
                  const chosen = manualMatches[manualActiveIndex];
                  if (chosen) handleManualSelect(chosen.student, chosen.record);
                } else if (e.key === 'Escape') {
                  setManualDropdownOpen(false);
                  setManualActiveIndex(-1);
                }
              }}
              placeholder="No RFID card? Search student by Full Name, 10-digit ID, or RFID..."
              className="h-[46px] w-full rounded-xl bg-[#EDF4EF] pl-10 pr-9 text-[13.5px] font-medium text-ink-primary placeholder:font-normal placeholder:text-ink-secondary focus:bg-[#E4EFE8] focus:outline-none"
            />
            {manualQuery.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setManualQuery('');
                  setManualDropdownOpen(false);
                }}
                aria-label="Clear student lookup"
                className="absolute right-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-ink-secondary hover:bg-[#DCE8DF] hover:text-ink-primary"
              >
                <Xmark className="h-3.5 w-3.5" />
              </button>
            )}

            {/* Instant Lookup Results Dropdown */}
            {manualDropdownOpen && manualQuery.trim().length >= 2 && (
              <div className="absolute left-0 right-0 top-full z-50 mt-1.5 overflow-hidden rounded-2xl bg-[#FFFFFF] p-1.5 shadow-[0_14px_32px_-8px_rgba(20,31,24,0.18)]">
                {manualMatches.length === 0 ? (
                  <p className="px-3.5 py-3 text-center text-[12.5px] text-ink-secondary">
                    No student found matching &ldquo;{manualQuery.trim()}&rdquo;.
                  </p>
                ) : (
                  <div className="max-h-72 space-y-0.5 overflow-y-auto">
                    {manualMatches.map(({ student, record, fullName }, idx) => (
                      <button
                        key={record.id}
                        type="button"
                        onMouseEnter={() => setManualActiveIndex(idx)}
                        onClick={() => handleManualSelect(student, record)}
                        className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                          idx === manualActiveIndex ? 'bg-brand-soft' : 'hover:bg-[#EDF4EF]'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex aspect-[3/4] w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#EDF4EF]">
                            {record.photo_url ? (
                              <img
                                src={record.photo_url}
                                alt={fullName}
                                loading="lazy"
                                decoding="async"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <User className="h-4 w-4 text-ink-secondary" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-semibold text-ink-primary">
                              {fullName}
                            </p>
                            <p className="tabular-nums truncate text-[11.5px] text-ink-secondary">
                              {record.department_student_id} • {record.department} (
                              {record.year_level})
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                              record.yearbook_claimed
                                ? 'bg-brand-soft text-brand'
                                : 'bg-gold-soft text-gold-ink'
                            }`}
                          >
                            {record.yearbook_claimed ? 'YB Claimed' : 'YB Pending'}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                              record.school_papers_claimed
                                ? 'bg-brand-soft text-brand'
                                : 'bg-gold-soft text-gold-ink'
                            }`}
                          >
                            {record.school_papers_claimed ? 'SP Claimed' : 'SP Pending'}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Claiming Logs Table & Filters */}
      <div className="card-archival overflow-hidden">
        <div className="p-4 overflow-visible">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-12">
            <SearchInputWithRecents
              storageKey="claiming-logs"
              value={logSearch}
              onChange={setLogSearch}
              placeholder="Search claim logs by student name or ID..."
              className="xl:col-span-4"
            />
            <div className="xl:col-span-3">
              <HoverDropdown
                value={logItemFilter}
                options={LOG_ITEM_OPTIONS}
                placeholder="All Items"
                onChange={setLogItemFilter}
              />
            </div>
            <div className="xl:col-span-3">
              <HoverDropdown
                value={logDeptFilter}
                options={LOG_DEPARTMENT_OPTIONS}
                placeholder="All Departments"
                onChange={setLogDeptFilter}
              />
            </div>
            <div className="xl:col-span-2">
              <HoverDropdown
                value={logSyFilter}
                options={logSchoolYearOptions}
                placeholder="All School Years"
                onChange={setLogSyFilter}
              />
            </div>
          </div>

          {hasActiveLogFilters && (
            <div className="mt-3 flex items-center justify-between text-[12px] text-ink-secondary">
              <span className="tabular-nums">
                Showing <strong className="text-ink-primary">{filteredLogs.length}</strong> of{' '}
                <strong className="text-ink-primary">{claimingLogs.length}</strong> claim logs
              </span>
              <UiButton
                variant="subtle"
                size="sm"
                onClick={() => {
                  setLogSearch('');
                  setLogItemFilter('ALL');
                  setLogDeptFilter('ALL');
                  setLogSyFilter('ALL');
                }}
              >
                <Refresh className="h-3.5 w-3.5" />
                <span>Reset filters</span>
              </UiButton>
            </div>
          )}
        </div>

        <div ref={logsScrollRef} className="max-h-[540px] overflow-auto">
          <table className="min-w-full border-collapse text-left">
            <thead className="sticky top-0 z-10 bg-canvas">
              <tr className="bg-canvas">
                <th className="typo-meta-header whitespace-nowrap px-4 py-3">Date &amp; Time Claimed</th>
                <th className="typo-meta-header whitespace-nowrap px-4 py-3">Student ID</th>
                <th className="typo-meta-header whitespace-nowrap px-4 py-3">Student Full Name</th>
                <th className="typo-meta-header whitespace-nowrap px-4 py-3">Department &amp; Course/Strand</th>
                <th className="typo-meta-header whitespace-nowrap px-4 py-3">School Year</th>
                <th className="typo-meta-header whitespace-nowrap px-4 py-3">Claimed Item(s)</th>
                <th className="typo-meta-header whitespace-nowrap px-4 py-3">Verification Method</th>
                <th className="typo-meta-header whitespace-nowrap px-4 py-3 text-right">Approved By (Staff)</th>
              </tr>
            </thead>
            <tbody className="text-[13px]">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-ink-secondary">
                    {claimingLogs.length === 0
                      ? 'No claiming transactions recorded yet. Tap an RFID card or search a student above to log a release.'
                      : 'No claiming logs match your active filters.'}
                  </td>
                </tr>
              ) : shouldVirtualizeLogs ? (
                <>
                  {logPaddingTop > 0 && (
                    <tr aria-hidden="true">
                      <td colSpan={8} style={{ height: `${logPaddingTop}px`, padding: 0 }} />
                    </tr>
                  )}
                  {virtualLogItems.map((virtualRow) => {
                    const log = filteredLogs[virtualRow.index];
                    if (!log) return null;
                    return <ClaimLogRow key={log.id} log={log} />;
                  })}
                  {logPaddingBottom > 0 && (
                    <tr aria-hidden="true">
                      <td colSpan={8} style={{ height: `${logPaddingBottom}px`, padding: 0 }} />
                    </tr>
                  )}
                </>
              ) : (
                filteredLogs.map((log) => <ClaimLogRow key={log.id} log={log} />)
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confirm Claim & Staff Approval Modal */}
      <ClaimApprovalModal
        target={approvalTarget}
        actorName={actorName}
        actorStaffId={actorStaffId}
        onClose={handleCloseApprovalModal}
        onApproveClaim={onApproveClaim}
        onBindRfid={onBindRfid}
      />

      {/* Export Claim Logs Modal */}
      <ClaimExportModal
        open={exportModalOpen}
        logs={claimingLogs}
        schoolYearOptions={logSchoolYearOptions}
        initialItemFilter={logItemFilter}
        initialDepartmentFilter={logDeptFilter}
        initialSchoolYearFilter={logSyFilter}
        onClose={() => setExportModalOpen(false)}
        onExportComplete={(msg) => onInfoToast('Claim Logs Exported', msg)}
      />
    </section>
  );
}

const ClaimLogRow = memo(function ClaimLogRow({ log }: { log: ClaimingLogDTO }) {
  return (
    <tr className="transition-colors hover:bg-brand-soft/40">
      <td className="tabular-nums whitespace-nowrap px-4 py-3 text-ink-secondary">
        {formatLogDateTime(log.claimed_at)}
      </td>
      <td className="tabular-nums whitespace-nowrap px-4 py-3 font-medium text-ink-primary">
        {log.institutional_student_id}
      </td>
      <td className="px-4 py-3 font-semibold text-ink-primary">
        <div>{log.student_full_name}</div>
        {log.remarks && (
          <p className="mt-0.5 text-[11.5px] font-normal text-ink-secondary">Note: {log.remarks}</p>
        )}
      </td>
      <td className="px-4 py-3">
        <p className="font-medium text-ink-primary">{log.department}</p>
        <p className="text-[12px] text-ink-secondary">
          {log.course_or_strand || 'General Curriculum'}
        </p>
      </td>
      <td className="tabular-nums whitespace-nowrap px-4 py-3 text-ink-primary">
        {log.school_year ? `SY ${log.school_year}` : '—'}
      </td>
      <td className="whitespace-nowrap px-4 py-3">
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${
            log.item_type === 'both'
              ? 'bg-brand text-white'
              : log.item_type === 'yearbook'
                ? 'bg-brand-soft text-brand'
                : 'bg-gold-soft text-gold-ink'
          }`}
        >
          {log.item_type === 'both'
            ? 'Both'
            : log.item_type === 'yearbook'
              ? 'Yearbook'
              : 'School Papers'}
        </span>
      </td>
      <td className="whitespace-nowrap px-4 py-3">
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11.5px] font-medium ${
            log.verification_method === 'rfid_tap'
              ? 'bg-[#EDF4EF] text-brand'
              : 'bg-[#F3F4F6] text-ink-secondary'
          }`}
        >
          {log.verification_method === 'rfid_tap' ? 'RFID Tap' : 'Manual Name Search'}
        </span>
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-right font-medium text-ink-primary">
        {log.approved_by_name}
      </td>
    </tr>
  );
});
