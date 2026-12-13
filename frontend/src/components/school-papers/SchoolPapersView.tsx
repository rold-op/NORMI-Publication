import { useState } from 'react';
import {
  EditPencil,
  JournalPage,
  Plus,
  Xmark,
} from 'iconoir-react';
import {
  PAPER_CATEGORIES,
  PAPER_STATUSES,
  type SchoolPaperDTO,
} from '@api/contracts/schoolPapers.contract';
import { HoverDropdown } from '../common/HoverDropdown';
import { SearchInputWithRecents } from '../common/SearchInputWithRecents';
import { UiButton } from '../common/UiButton';
import { ScrollReveal } from '../motion/MotionPrimitives';

interface SchoolPapersViewProps {
  schoolPapers: SchoolPaperDTO[];
  onOpenNewPaper: () => void;
  onOpenEditPaper: (paper: SchoolPaperDTO) => void;
}

export function SchoolPapersView({
  schoolPapers,
  onOpenNewPaper,
  onOpenEditPaper,
}: SchoolPapersViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [previewCover, setPreviewCover] = useState<{ title: string; url: string } | null>(null);

  const categoryOptions = [
    { value: 'ALL', label: 'All Publication Formats' },
    ...PAPER_CATEGORIES.map((c) => ({ value: c, label: c })),
  ];

  const statusOptions = [
    { value: 'ALL', label: 'All Editorial Statuses' },
    ...PAPER_STATUSES.map((s) => ({ value: s, label: s })),
  ];

  const filtered = schoolPapers.filter((sp) => {
    const q = search.trim().toLowerCase();
    if (q) {
      const hay = `${sp.volume_issue} ${sp.title} ${sp.headline} ${sp.managing_editor}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (categoryFilter !== 'ALL' && sp.category !== categoryFilter) return false;
    if (statusFilter !== 'ALL' && sp.status !== statusFilter) return false;
    return true;
  });

  const publishedCount = schoolPapers.filter((s) => s.status === 'Published').length;
  const inProgressCount = schoolPapers.filter((s) => s.status !== 'Published').length;
  const latestVol = schoolPapers[0]?.volume_issue ?? '—';

  return (
    <section id="view-school-papers" className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="typo-page-title">School Papers</h2>
          <p className="mt-1 text-[13.5px] text-ink-secondary">
            Catalog of The Norminian campus newspapers, literary folios, magazines, and supplements.
          </p>
        </div>
        <UiButton variant="primary" size="md" onClick={onOpenNewPaper}>
          <Plus className="h-4 w-4" />
          <span>Publish / Log Issue</span>
        </UiButton>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card-archival p-5">
          <p className="typo-meta-header">Total Archived Issues</p>
          <p className="tabular-nums mt-2 text-[28px] font-bold leading-none tracking-[-0.03em] text-ink-primary">
            {schoolPapers.length}
          </p>
          <p className="mt-3.5 text-[12px] text-ink-secondary">Across 4 publication formats</p>
        </div>
        <div className="card-archival p-5">
          <p className="typo-meta-header">Published Issues</p>
          <p className="tabular-nums mt-2 text-[28px] font-bold leading-none tracking-[-0.03em] text-brand">
            {publishedCount}
          </p>
          <p className="mt-3.5 text-[12px] text-ink-secondary">Released to campus archive</p>
        </div>
        <div className="card-archival p-5">
          <p className="typo-meta-header">In Copyediting / Layout</p>
          <p className="tabular-nums mt-2 text-[28px] font-bold leading-none tracking-[-0.03em] text-gold-ink">
            {inProgressCount}
          </p>
          <p className="mt-3.5 text-[12px] text-ink-secondary">Active newsroom pipeline</p>
        </div>
        <div className="card-archival p-5">
          <p className="typo-meta-header">Latest Volume</p>
          <p className="tabular-nums mt-2 text-[22px] font-bold leading-none tracking-[-0.03em] text-ink-primary">
            {latestVol}
          </p>
          <p className="mt-3.5 text-[12px] text-ink-secondary">Most recent press log</p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="card-archival p-4 overflow-visible">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <SearchInputWithRecents
            storageKey="school-papers"
            value={search}
            onChange={setSearch}
            placeholder="Search issue title, cover headline, volume, or managing editor..."
            className="md:col-span-6"
          />
          <div className="md:col-span-3">
            <HoverDropdown
              value={categoryFilter}
              options={categoryOptions}
              placeholder="All Publication Formats"
              onChange={setCategoryFilter}
            />
          </div>
          <div className="md:col-span-3">
            <HoverDropdown
              value={statusFilter}
              options={statusOptions}
              placeholder="All Editorial Statuses"
              onChange={setStatusFilter}
            />
          </div>
        </div>
      </div>

      {/* Periodicals Catalog Grid (Photo-only resting cards + bottom slide-up hover drawer) */}
      {filtered.length === 0 ? (
        <div className="card-archival flex flex-col items-center justify-center px-6 py-14 text-center">
          <JournalPage className="h-8 w-8 text-ink-secondary/60" />
          <p className="mt-3 text-[14px] font-semibold text-ink-primary">
            No school paper issues match your filters
          </p>
          <p className="mt-1 text-[12.5px] text-ink-secondary">
            Publish a new issue or adjust your search and format filters above.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((sp, idx) => (
            <ScrollReveal key={sp.id} delay={(idx % 4) * 0.04}>
              <article
                tabIndex={0}
                className="group relative aspect-[3/4] w-full overflow-hidden rounded-2xl bg-[#FFFFFF] p-3.5 shadow-[0_4px_20px_-6px_rgba(20,31,24,0.10)] transition-shadow duration-300 hover:shadow-[0_14px_34px_-10px_rgba(20,31,24,0.22)] focus-within:ring-2 focus-within:ring-brand/40 focus:outline-none"
              >
                {/* Padded, centered, non-stretched cover photo (Photo-only resting state) */}
                <button
                  type="button"
                  onClick={() =>
                    sp.cover_photo_url
                      ? setPreviewCover({ title: sp.title, url: sp.cover_photo_url })
                      : onOpenEditPaper(sp)
                  }
                  aria-label={
                    sp.cover_photo_url ? `Preview ${sp.title} cover` : `Upload cover for ${sp.title}`
                  }
                  className="flex h-full w-full items-center justify-center overflow-hidden rounded-xl bg-[#F4F8F5] focus:outline-none"
                >
                  {sp.cover_photo_url ? (
                    <img
                      src={sp.cover_photo_url}
                      alt={`${sp.title} cover`}
                      loading="lazy"
                      decoding="async"
                      className="max-h-full max-w-full select-none object-contain"
                    />
                  ) : (
                    <JournalPage className="h-12 w-12 text-ink-secondary/45" />
                  )}
                </button>

                {/* Bottom Slide-Up Hover Drawer (solid NORMI forest-green theme, gentle 150ms hover-in delay, instant hover-out) */}
                <div className="absolute inset-x-0 bottom-0 flex min-h-[30%] translate-y-[102%] flex-col justify-between gap-2 bg-[#17582D] px-4 py-3.5 text-white transition-transform duration-300 delay-0 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] group-hover:translate-y-0 group-hover:delay-150 group-focus-within:translate-y-0 group-focus-within:delay-150">
                  <div className="min-w-0">
                    <p className="tabular-nums truncate text-[11.5px] font-semibold text-[#F5C14A]">
                      {sp.volume_issue} • SY {sp.school_year}
                    </p>
                    <h3 className="mt-0.5 truncate text-[14.5px] font-bold leading-snug tracking-[-0.015em] text-white">
                      {sp.title}
                    </h3>
                    {sp.headline && (
                      <p className="mt-0.5 truncate text-[12px] font-medium text-white/85">
                        {sp.headline}
                      </p>
                    )}
                    <p className="tabular-nums mt-0.5 truncate text-[11.5px] font-medium text-white/75">
                      {sp.release_date || 'Pending Release'} • {sp.pages} pp.
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="truncate text-[11px] font-semibold text-white/80">
                      {sp.category}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenEditPaper(sp)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#17582D] transition-colors hover:bg-[#EDF4EF]"
                    >
                      <EditPencil className="h-3 w-3" />
                      <span>Edit</span>
                    </button>
                  </div>
                </div>
              </article>
            </ScrollReveal>
          ))}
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
