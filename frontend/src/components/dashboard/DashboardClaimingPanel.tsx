import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookStack,
  CheckCircle,
  Clock,
  JournalPage,
  User,
} from 'iconoir-react';
import type { ClaimingLogDTO } from '@api/contracts/claiming.contract';
import type { Department, StudentWithRecordsDTO } from '@api/contracts/students.contract';
import { HoverDropdown } from '../common/HoverDropdown';
import { UiButton } from '../common/UiButton';

interface DashboardClaimingPanelProps {
  students: StudentWithRecordsDTO[];
  claimingLogs: ClaimingLogDTO[];
  availableSchoolYears: string[];
  onNavigateClaiming: () => void;
}

const BREAKDOWN_DEPARTMENTS: Array<{ value: Department; label: string }> = [
  { value: 'Elementary', label: 'Elementary' },
  { value: 'Junior High', label: 'Junior High School' },
  { value: 'Senior High', label: 'Senior High School' },
  { value: 'College', label: 'College' },
];

function formatSmartTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;

  const now = new Date();
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();

  const timePart = date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });

  if (isToday) return `Today, ${timePart}`;
  if (isYesterday) return `Yesterday, ${timePart}`;
  return `${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${timePart}`;
}

export function DashboardClaimingPanel({
  students,
  claimingLogs,
  availableSchoolYears,
  onNavigateClaiming,
}: DashboardClaimingPanelProps) {
  const latestSy = availableSchoolYears[0] ?? 'ALL';
  const [panelSy, setPanelSy] = useState<string>(latestSy);
  const [itemTab, setItemTab] = useState<'ALL' | 'yearbook' | 'school_papers'>('ALL');

  const syOptions = useMemo(() => {
    const merged = Array.from(
      new Set([
        ...availableSchoolYears,
        ...claimingLogs
          .map((l) => l.school_year)
          .filter((sy): sy is string => Boolean(sy && sy.trim())),
      ])
    ).sort((a, b) => b.localeCompare(a));

    return [
      { value: 'ALL', label: 'All School Years' },
      ...merged.map((sy) => ({ value: sy, label: `SY ${sy}` })),
    ];
  }, [availableSchoolYears, claimingLogs]);

  // Build portrait lookup map for fast thumbnail rendering in recent logs table
  const portraitByRecordId = useMemo(() => {
    const map = new Map<string, string>();
    for (const st of students) {
      for (const rec of st.records) {
        if (rec.photo_url) {
          map.set(rec.id, rec.photo_url);
          if (!map.has(st.id)) map.set(st.id, rec.photo_url);
        }
      }
    }
    return map;
  }, [students]);

  // Filter academic records by selected school year
  const scopedRecords = useMemo(() => {
    const flat = students.flatMap((student) => student.records);
    if (panelSy === 'ALL') return flat;
    return flat.filter((rec) => rec.school_year_graduated === panelSy);
  }, [students, panelSy]);

  // 4 Summary KPI metrics
  const kpis = useMemo(() => {
    const totalEligible = scopedRecords.length;
    const yearbooksClaimed = scopedRecords.filter((r) => Boolean(r.yearbook_claimed)).length;
    const papersClaimed = scopedRecords.filter((r) => Boolean(r.school_papers_claimed)).length;
    const fullyClaimed = scopedRecords.filter(
      (r) => Boolean(r.yearbook_claimed) && Boolean(r.school_papers_claimed)
    ).length;
    const pendingUnclaimed = scopedRecords.filter(
      (r) => !r.yearbook_claimed || !r.school_papers_claimed
    ).length;

    const ybPct = totalEligible > 0 ? Math.round((yearbooksClaimed / totalEligible) * 100) : 0;
    const spPct = totalEligible > 0 ? Math.round((papersClaimed / totalEligible) * 100) : 0;

    return {
      totalEligible,
      yearbooksClaimed,
      papersClaimed,
      fullyClaimed,
      pendingUnclaimed,
      ybPct,
      spPct,
    };
  }, [scopedRecords]);

  // Department Breakdown across Elementary, JHS, SHS, College
  const departmentBreakdown = useMemo(() => {
    return BREAKDOWN_DEPARTMENTS.map(({ value, label }) => {
      const deptRecs = scopedRecords.filter((r) => r.department === value);
      const total = deptRecs.length;
      const claimed = deptRecs.filter(
        (r) => Boolean(r.yearbook_claimed) || Boolean(r.school_papers_claimed)
      ).length;
      const pct = total > 0 ? Math.round((claimed / total) * 100) : 0;
      return { value, label, claimed, total, pct };
    });
  }, [scopedRecords]);

  // 10 Most Recent Claiming Records (filtered by SY + item tab)
  const recentClaims = useMemo(() => {
    return claimingLogs
      .filter((log) => {
        if (panelSy !== 'ALL' && (log.school_year ?? '') !== panelSy) return false;
        if (itemTab === 'yearbook' && log.item_type !== 'yearbook' && log.item_type !== 'both') {
          return false;
        }
        if (
          itemTab === 'school_papers' &&
          log.item_type !== 'school_papers' &&
          log.item_type !== 'both'
        ) {
          return false;
        }
        return true;
      })
      .slice(0, 10);
  }, [claimingLogs, panelSy, itemTab]);

  return (
    <div className="card-archival space-y-5 p-5 overflow-visible">
      {/* A. Header & Quick Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="typo-card-heading">Yearbook &amp; School Papers Claiming</h3>
          <p className="mt-0.5 text-[12.5px] text-ink-secondary">
            Live claiming progress across departments and the 10 most recent physical releases.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="w-44">
            <HoverDropdown
              value={panelSy}
              options={syOptions}
              placeholder="All School Years"
              onChange={setPanelSy}
            />
          </div>
          <UiButton variant="subtle" size="sm" onClick={onNavigateClaiming}>
            <span>View Full Claiming Logs</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </UiButton>
        </div>
      </div>

      {/* B. Summary KPI Stat Row (4 Compact Cards) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl bg-[#F6F9F7] p-4">
          <div className="flex items-center justify-between">
            <p className="typo-meta-header">Yearbooks Claimed</p>
            <BookStack className="h-4 w-4 text-brand" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="tabular-nums text-[24px] font-bold leading-none text-brand">
              {kpis.yearbooksClaimed.toLocaleString()}
            </span>
            <span className="tabular-nums rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand">
              {kpis.ybPct}%
            </span>
          </div>
          <p className="tabular-nums mt-1.5 text-[11.5px] text-ink-secondary">
            of {kpis.totalEligible.toLocaleString()} eligible records
          </p>
        </div>

        <div className="rounded-xl bg-[#F6F9F7] p-4">
          <div className="flex items-center justify-between">
            <p className="typo-meta-header">School Papers Claimed</p>
            <JournalPage className="h-4 w-4 text-brand" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="tabular-nums text-[24px] font-bold leading-none text-brand">
              {kpis.papersClaimed.toLocaleString()}
            </span>
            <span className="tabular-nums rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand">
              {kpis.spPct}%
            </span>
          </div>
          <p className="tabular-nums mt-1.5 text-[11.5px] text-ink-secondary">
            of {kpis.totalEligible.toLocaleString()} eligible records
          </p>
        </div>

        <div className="rounded-xl bg-[#F6F9F7] p-4">
          <div className="flex items-center justify-between">
            <p className="typo-meta-header">Fully Claimed (Both)</p>
            <CheckCircle className="h-4 w-4 text-brand" />
          </div>
          <p className="tabular-nums mt-2 text-[24px] font-bold leading-none text-ink-primary">
            {kpis.fullyClaimed.toLocaleString()}
          </p>
          <p className="mt-1.5 text-[11.5px] text-ink-secondary">
            Yearbook &amp; school papers released
          </p>
        </div>

        <div className="rounded-xl bg-[#F6F9F7] p-4">
          <div className="flex items-center justify-between">
            <p className="typo-meta-header">Pending / Unclaimed</p>
            <Clock className="h-4 w-4 text-gold-ink" />
          </div>
          <p className="tabular-nums mt-2 text-[24px] font-bold leading-none text-gold-ink">
            {kpis.pendingUnclaimed.toLocaleString()}
          </p>
          <p className="mt-1.5 text-[11.5px] text-ink-secondary">
            At least one item still unclaimed
          </p>
        </div>
      </div>

      {/* C. Department Breakdown Bar / Mini-Summary */}
      <div className="rounded-xl bg-[#F6F9F7] p-4">
        <p className="typo-meta-header mb-3">Department Claiming Progress</p>
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {departmentBreakdown.map((dept) => (
            <div key={dept.value} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <span className="truncate font-semibold text-ink-primary">{dept.label}</span>
                <span className="tabular-nums shrink-0 font-medium text-ink-secondary">
                  {dept.claimed.toLocaleString()} / {dept.total.toLocaleString()} ({dept.pct}%)
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#E1EAE3]">
                <div
                  className="h-full rounded-full bg-brand transition-all duration-300"
                  style={{ width: `${dept.pct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* D. Recent Claiming Records Table (10 Most Recent + Quick Filter Tabs) */}
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="typo-meta-header">Recent Claiming Records (Latest 10)</p>
          <div className="inline-flex items-center gap-1 rounded-[12px] bg-[#EDF4EF] p-1">
            {(
              [
                { id: 'ALL', label: 'All' },
                { id: 'yearbook', label: 'Yearbook' },
                { id: 'school_papers', label: 'School Papers' },
              ] as const
            ).map((tab) => {
              const active = itemTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setItemTab(tab.id)}
                  className={`rounded-[9px] px-3 py-1 text-[12px] font-semibold transition-colors ${
                    active
                      ? 'bg-brand text-white'
                      : 'text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full border-collapse text-left">
            <thead>
              <tr className="rounded-lg bg-canvas">
                <th className="typo-meta-header rounded-l-lg px-3.5 py-2.5">Student Name &amp; ID</th>
                <th className="typo-meta-header px-3.5 py-2.5">Department / Course or Strand</th>
                <th className="typo-meta-header px-3.5 py-2.5">Item Claimed</th>
                <th className="typo-meta-header px-3.5 py-2.5">Method</th>
                <th className="typo-meta-header px-3.5 py-2.5">Approved By</th>
                <th className="typo-meta-header rounded-r-lg px-3.5 py-2.5 text-right">
                  Date &amp; Time
                </th>
              </tr>
            </thead>
            <tbody className="text-[12.5px]">
              {recentClaims.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-ink-secondary">
                    No claiming records found for the selected school year.
                  </td>
                </tr>
              ) : (
                recentClaims.map((log) => {
                  const thumb =
                    (log.record_id ? portraitByRecordId.get(log.record_id) : undefined) ??
                    portraitByRecordId.get(log.student_id);

                  return (
                    <tr key={log.id} className="transition-colors hover:bg-brand-soft/40">
                      <td className="px-3.5 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#EDF4EF]">
                            {thumb ? (
                              <img
                                src={thumb}
                                alt={log.student_full_name}
                                loading="lazy"
                                decoding="async"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <User className="h-4 w-4 text-ink-secondary" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-ink-primary">
                              {log.student_full_name}
                            </p>
                            <p className="tabular-nums text-[11.5px] text-ink-secondary">
                              {log.institutional_student_id}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5">
                        <p className="font-medium text-ink-primary">{log.department}</p>
                        <p className="truncate text-[11.5px] text-ink-secondary">
                          {log.course_or_strand || 'General Curriculum'}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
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
                      <td className="whitespace-nowrap px-3.5 py-2.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                            log.verification_method === 'rfid_tap'
                              ? 'bg-[#EDF4EF] text-brand'
                              : 'bg-[#F3F4F6] text-ink-secondary'
                          }`}
                        >
                          {log.verification_method === 'rfid_tap' ? 'RFID Tap' : 'Manual Search'}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 font-medium text-ink-secondary">
                        {log.approved_by_name}
                      </td>
                      <td className="tabular-nums whitespace-nowrap px-3.5 py-2.5 text-right text-ink-secondary">
                        {formatSmartTimestamp(log.claimed_at)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
