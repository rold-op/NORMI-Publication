import { useState } from 'react';
import {
  ArrowRight,
  BookStack,
  EditPencil,
  Plus,
  Search,
} from 'iconoir-react';
import { isGraduatingTier, type StudentWithRecordsDTO } from '@api/contracts/students.contract';
import {
  YEARBOOK_SCOPES,
  YEARBOOK_STATUSES,
  type YearbookDTO,
  type YearbookStatus,
} from '@api/contracts/yearbooks.contract';
import { HoverDropdown } from '../common/HoverDropdown';
import { UiButton } from '../common/UiButton';
import { ScrollReveal } from '../motion/MotionPrimitives';

interface YearbooksViewProps {
  yearbooks: YearbookDTO[];
  students: StudentWithRecordsDTO[];
  onOpenNewYearbook: () => void;
  onOpenEditYearbook: (yb: YearbookDTO) => void;
  onInspectBatchRoster: (schoolYear: string) => void;
}

const STATUS_BADGE_MAP: Record<YearbookStatus, string> = {
  Published: 'bg-brand-soft text-brand',
  'For Printing': 'bg-gold-soft text-gold-ink',
  'Layout Review': 'bg-gold-soft text-gold-ink',
  Drafting: 'bg-canvas text-ink-secondary border border-hairline',
};

export function YearbooksView({
  yearbooks,
  students,
  onOpenNewYearbook,
  onOpenEditYearbook,
  onInspectBatchRoster,
}: YearbooksViewProps) {
  const [search, setSearch] = useState('');
  const [scopeFilter, setScopeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const scopeOptions = [
    { value: 'ALL', label: 'All Department Scopes' },
    ...YEARBOOK_SCOPES.map((s) => ({ value: s, label: s })),
  ];

  const statusOptions = [
    { value: 'ALL', label: 'All Production Statuses' },
    ...YEARBOOK_STATUSES.map((s) => ({ value: s, label: s })),
  ];

  const filtered = yearbooks.filter((yb) => {
    const q = search.trim().toLowerCase();
    if (q) {
      const hay = `${yb.title} ${yb.theme ?? ''} ${yb.school_year} ${yb.editor_in_chief}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (scopeFilter !== 'ALL' && yb.scope !== scopeFilter) return false;
    if (statusFilter !== 'ALL' && yb.status !== statusFilter) return false;
    return true;
  });

  const inPressCount = yearbooks.filter((y) => y.status !== 'Published').length;
  const publishedCount = yearbooks.filter((y) => y.status === 'Published').length;
  const totalPages = yearbooks.reduce((sum, y) => sum + y.pages, 0);

  const computeBatchReadiness = (sy: string, scope: string) => {
    const matchingRecords = students.flatMap((s) => s.records).filter((rec) => {
      if (rec.school_year_graduated !== sy) return false;
      if (!isGraduatingTier(rec.department, rec.year_level)) return false;
      if (scope === 'College & Senior High') {
        return rec.department === 'College' || rec.department === 'Senior High';
      }
      if (scope === 'Basic Education (K-10)') {
        return rec.department === 'Kinder' || rec.department === 'Elementary' || rec.department === 'Junior High';
      }
      if (scope === 'Masteral & College') {
        return rec.department === 'Masteral' || rec.department === 'College';
      }
      return true;
    });

    const uploaded = matchingRecords.filter((r) => Boolean(r.photo_url)).length;
    const pct =
      matchingRecords.length === 0 ? 0 : Math.round((uploaded / matchingRecords.length) * 100);
    return { uploaded, total: matchingRecords.length, pct };
  };

  return (
    <section id="view-yearbooks" className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="typo-page-title">Yearbooks</h2>
          <p className="mt-1 text-[13.5px] text-ink-secondary">
            Annual commemorative volumes linked directly to graduating portrait readiness.
          </p>
        </div>
        <UiButton variant="primary" size="md" onClick={onOpenNewYearbook}>
          <Plus className="h-4 w-4" />
          <span>New Yearbook Edition</span>
        </UiButton>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card-archival p-5">
          <p className="typo-meta-header">Total Yearbook Editions</p>
          <p className="tabular-nums mt-2 text-[28px] font-bold leading-none tracking-[-0.03em] text-ink-primary">
            {yearbooks.length}
          </p>
          <p className="mt-3.5 text-[12px] text-ink-secondary">Archival cataloged volumes</p>
        </div>
        <div className="card-archival p-5">
          <p className="typo-meta-header">In Layout &amp; Press</p>
          <p className="tabular-nums mt-2 text-[28px] font-bold leading-none tracking-[-0.03em] text-gold-ink">
            {inPressCount}
          </p>
          <p className="mt-3.5 text-[12px] text-ink-secondary">Drafting, review, or printing</p>
        </div>
        <div className="card-archival p-5">
          <p className="typo-meta-header">Published &amp; Released</p>
          <p className="tabular-nums mt-2 text-[28px] font-bold leading-none tracking-[-0.03em] text-brand">
            {publishedCount}
          </p>
          <p className="mt-3.5 text-[12px] text-ink-secondary">Distributed to alumni batches</p>
        </div>
        <div className="card-archival p-5">
          <p className="typo-meta-header">Total Archived Pages</p>
          <p className="tabular-nums mt-2 text-[28px] font-bold leading-none tracking-[-0.03em] text-ink-primary">
            {totalPages.toLocaleString()}
          </p>
          <p className="mt-3.5 text-[12px] text-ink-secondary">Printed &amp; layout folio count</p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="card-archival p-4 overflow-visible">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search volume title, batch SY, or Editor-in-Chief..."
              className="w-full rounded-xl bg-[#EDF4EF] py-2 pl-9 pr-3 text-[13px] text-ink-primary placeholder:text-ink-secondary focus:bg-[#EDF4EF] focus:outline-none"
            />
          </div>
          <div className="md:col-span-3">
            <HoverDropdown
              value={scopeFilter}
              options={scopeOptions}
              placeholder="All Department Scopes"
              onChange={setScopeFilter}
            />
          </div>
          <div className="md:col-span-3">
            <HoverDropdown
              value={statusFilter}
              options={statusOptions}
              placeholder="All Production Statuses"
              onChange={setStatusFilter}
            />
          </div>
        </div>
      </div>

      {/* Catalog Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {filtered.map((yb, idx) => {
          const readiness = computeBatchReadiness(yb.school_year, yb.scope);
          return (
            <ScrollReveal key={yb.id} delay={(idx % 2) * 0.05}>
              <article className="card-archival flex h-full flex-col justify-between p-5">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="tabular-nums inline-flex items-center gap-1.5 rounded-md bg-canvas px-2.5 py-1 text-[12px] font-semibold text-ink-primary border border-hairline">
                    <BookStack className="h-3.5 w-3.5 text-brand" />
                    SY {yb.school_year} Batch
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-medium ${STATUS_BADGE_MAP[yb.status]}`}
                  >
                    {yb.status}
                  </span>
                </div>

                <h3 className="typo-card-heading mt-3">{yb.title}</h3>
                {yb.theme && (
                  <p className="mt-1 text-[13px] text-ink-secondary">{yb.theme}</p>
                )}

                <dl className="mt-4 grid grid-cols-3 gap-3 rounded-lg border border-hairline bg-canvas p-3 text-[12px]">
                  <div>
                    <dt className="typo-meta-header">Scope</dt>
                    <dd className="mt-0.5 font-medium text-ink-primary">{yb.scope}</dd>
                  </div>
                  <div>
                    <dt className="typo-meta-header">Editor-in-Chief</dt>
                    <dd className="mt-0.5 font-medium text-ink-primary">{yb.editor_in_chief}</dd>
                  </div>
                  <div>
                    <dt className="typo-meta-header">Pages</dt>
                    <dd className="tabular-nums mt-0.5 font-semibold text-ink-primary">
                      {yb.pages} pp.
                    </dd>
                  </div>
                </dl>

                {/* Live Batch Portrait Readiness Bar */}
                <div className="mt-4">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-medium text-ink-secondary">
                      Linked Batch Portrait Completion
                    </span>
                    <span className="tabular-nums font-semibold text-brand">
                      {readiness.uploaded}/{readiness.total} ({readiness.pct}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-canvas">
                    <div
                      className="h-full rounded-full bg-brand transition-all duration-300"
                      style={{ width: `${readiness.pct}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-4">
                <button
                  type="button"
                  onClick={() => onInspectBatchRoster(yb.school_year)}
                  className="btn-tactile inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-canvas px-3 py-1.5 text-[12.5px] font-medium text-ink-primary hover:border-brand/40 hover:bg-brand-soft hover:text-brand"
                >
                  <span>Inspect Batch Roster</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenEditYearbook(yb)}
                  className="btn-tactile inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3 py-1.5 text-[12.5px] font-medium text-ink-primary hover:border-brand/40 hover:bg-brand-soft hover:text-brand"
                >
                  <EditPencil className="h-3.5 w-3.5" />
                  <span>Edit Edition</span>
                </button>
              </div>
              </article>
            </ScrollReveal>
          );
        })}
      </div>
    </section>
  );
}
