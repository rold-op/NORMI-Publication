import { useState } from 'react';
import {
  ArrowRight,
  BookStack,
  EditPencil,
  Plus,
  Xmark,
} from 'iconoir-react';
import { isGraduatingTier, type StudentWithRecordsDTO } from '@api/contracts/students.contract';
import {
  YEARBOOK_SCOPES,
  YEARBOOK_STATUSES,
  type YearbookDTO,
} from '@api/contracts/yearbooks.contract';
import { HoverDropdown } from '../common/HoverDropdown';
import { SearchInputWithRecents } from '../common/SearchInputWithRecents';
import { UiButton } from '../common/UiButton';
import { ScrollReveal } from '../motion/MotionPrimitives';

interface YearbooksViewProps {
  yearbooks: YearbookDTO[];
  students: StudentWithRecordsDTO[];
  onOpenNewYearbook: () => void;
  onOpenEditYearbook: (yb: YearbookDTO) => void;
  onInspectBatchRoster: (schoolYear: string) => void;
}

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
  const [previewCover, setPreviewCover] = useState<{ title: string; url: string } | null>(null);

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
          <SearchInputWithRecents
            storageKey="yearbooks"
            value={search}
            onChange={setSearch}
            placeholder="Search volume title, batch SY, or Editor-in-Chief..."
            className="md:col-span-6"
          />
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

      {/* Catalog Grid (Photo-only resting cards + bottom slide-up hover drawer) */}
      {filtered.length === 0 ? (
        <div className="card-archival flex flex-col items-center justify-center px-6 py-14 text-center">
          <BookStack className="h-8 w-8 text-ink-secondary/60" />
          <p className="mt-3 text-[14px] font-semibold text-ink-primary">
            No yearbook editions match your filters
          </p>
          <p className="mt-1 text-[12.5px] text-ink-secondary">
            Create a new yearbook edition or adjust your search and status filters above.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((yb, idx) => {
            const readiness = computeBatchReadiness(yb.school_year, yb.scope);
            return (
              <ScrollReveal key={yb.id} delay={(idx % 4) * 0.04}>
                <article
                  tabIndex={0}
                  className="group relative aspect-[3/4] w-full overflow-hidden rounded-2xl bg-[#FFFFFF] p-3.5 shadow-[0_4px_20px_-6px_rgba(20,31,24,0.10)] transition-shadow duration-300 hover:shadow-[0_14px_34px_-10px_rgba(20,31,24,0.22)] focus-within:ring-2 focus-within:ring-brand/40 focus:outline-none"
                >
                  {/* Padded, centered, non-stretched cover photo (Photo-only resting state) */}
                  <button
                    type="button"
                    onClick={() =>
                      yb.cover_photo_url
                        ? setPreviewCover({ title: yb.title, url: yb.cover_photo_url })
                        : onOpenEditYearbook(yb)
                    }
                    aria-label={yb.cover_photo_url ? `Preview ${yb.title} cover` : `Upload cover for ${yb.title}`}
                    className="flex h-full w-full items-center justify-center overflow-hidden rounded-xl bg-[#F4F8F5] focus:outline-none"
                  >
                    {yb.cover_photo_url ? (
                      <img
                        src={yb.cover_photo_url}
                        alt={`${yb.title} cover`}
                        loading="lazy"
                        decoding="async"
                        className="max-h-full max-w-full select-none object-contain"
                      />
                    ) : (
                      <BookStack className="h-12 w-12 text-ink-secondary/45" />
                    )}
                  </button>

                  {/* Bottom Slide-Up Hover Drawer (solid NORMI forest-green theme, gentle 150ms hover-in delay, instant hover-out) */}
                  <div className="absolute inset-x-0 bottom-0 flex min-h-[30%] translate-y-[102%] flex-col justify-between gap-2 bg-[#17582D] px-4 py-3.5 text-white transition-transform duration-300 delay-0 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] group-hover:translate-y-0 group-hover:delay-150 group-focus-within:translate-y-0 group-focus-within:delay-150">
                    <div className="min-w-0">
                      <p className="tabular-nums truncate text-[11.5px] font-semibold text-[#F5C14A]">
                        SY {yb.school_year} • {yb.status} • {yb.pages} pp.
                      </p>
                      <h3 className="mt-0.5 truncate text-[14.5px] font-bold leading-snug tracking-[-0.015em] text-white">
                        {yb.title}
                      </h3>
                      <p className="mt-0.5 truncate text-[12px] font-medium text-white/85">
                        {yb.theme || `${yb.scope} • EIC: ${yb.editor_in_chief}`}
                      </p>
                      <p className="tabular-nums mt-0.5 truncate text-[11.5px] font-medium text-white/75">
                        Portraits: {readiness.uploaded}/{readiness.total} ({readiness.pct}%)
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onInspectBatchRoster(yb.school_year)}
                        className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1 text-[11.5px] font-semibold text-white transition-colors hover:bg-white/25"
                      >
                        <span>Roster</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenEditYearbook(yb)}
                        className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#17582D] transition-colors hover:bg-[#EDF4EF]"
                      >
                        <EditPencil className="h-3 w-3" />
                        <span>Edit</span>
                      </button>
                    </div>
                  </div>
                </article>
              </ScrollReveal>
            );
          })}
        </div>
      )}

      {/* Full-Size Cover Preview Lightbox */}
      {previewCover && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-ink-primary/60 backdrop-blur-xs"
            onClick={() => setPreviewCover(null)}
          />
          <div className="relative z-10 max-h-[90vh] max-w-lg overflow-hidden rounded-2xl bg-surface p-3 shadow-2xl">
            <div className="mb-2 flex items-center justify-between gap-3 px-1">
              <p className="truncate text-[13.5px] font-semibold text-ink-primary">
                {previewCover.title}
              </p>
              <button
                type="button"
                onClick={() => setPreviewCover(null)}
                aria-label="Close cover preview"
                className="rounded-lg p-1 text-ink-secondary hover:bg-canvas hover:text-ink-primary"
              >
                <Xmark className="h-4 w-4" />
              </button>
            </div>
            <img
              src={previewCover.url}
              alt={`${previewCover.title} cover`}
              className="max-h-[78vh] w-auto rounded-xl object-contain"
            />
          </div>
        </div>
      )}
    </section>
  );
}
