import { useState } from 'react';
import {
  EditPencil,
  Plus,
  Search,
} from 'iconoir-react';
import {
  PAPER_CATEGORIES,
  PAPER_STATUSES,
  type PaperStatus,
  type SchoolPaperDTO,
} from '@api/contracts/schoolPapers.contract';
import { HoverDropdown } from '../common/HoverDropdown';
import { UiButton } from '../common/UiButton';
import { ScrollReveal } from '../motion/MotionPrimitives';

interface SchoolPapersViewProps {
  schoolPapers: SchoolPaperDTO[];
  onOpenNewPaper: () => void;
  onOpenEditPaper: (paper: SchoolPaperDTO) => void;
}

const PAPER_STATUS_BADGE: Record<PaperStatus, string> = {
  Published: 'bg-brand-soft text-brand',
  Copyediting: 'bg-gold-soft text-gold-ink',
  Layouting: 'bg-gold-soft text-gold-ink',
};

export function SchoolPapersView({
  schoolPapers,
  onOpenNewPaper,
  onOpenEditPaper,
}: SchoolPapersViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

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
          <div className="relative md:col-span-6">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search issue title, cover headline, volume, or managing editor..."
              className="w-full rounded-xl bg-[#EDF4EF] py-2 pl-9 pr-3 text-[13px] text-ink-primary placeholder:text-ink-secondary focus:bg-[#EDF4EF] focus:outline-none"
            />
          </div>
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

      {/* Periodicals Table */}
      <ScrollReveal>
        <div className="card-archival overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-hairline bg-canvas">
                <th className="typo-meta-header px-4 py-3">Vol. &amp; Issue / SY</th>
                <th className="typo-meta-header px-4 py-3">
                  Edition Title, Cover Headline &amp; Managing Editor
                </th>
                <th className="typo-meta-header px-4 py-3">Format &amp; Pages</th>
                <th className="typo-meta-header px-4 py-3">Release Date</th>
                <th className="typo-meta-header px-4 py-3">Status</th>
                <th className="typo-meta-header px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="text-[13px]">
              {filtered.map((sp) => (
                <tr key={sp.id} className="transition-colors hover:bg-brand-soft/50">
                  <td className="px-4 py-3.5">
                    <p className="tabular-nums font-semibold text-ink-primary">{sp.volume_issue}</p>
                    <p className="tabular-nums mt-0.5 text-[12px] text-ink-secondary">
                      SY {sp.school_year}
                    </p>
                  </td>
                  <td className="max-w-md px-4 py-3.5">
                    <p className="font-semibold text-ink-primary">{sp.title}</p>
                    <p className="mt-0.5 text-[12.5px] text-ink-secondary">{sp.headline}</p>
                    <p className="mt-1 text-[11.5px] font-medium text-brand">
                      Managing Editor: {sp.managing_editor}
                    </p>
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="font-medium text-ink-primary">{sp.category}</p>
                    <p className="tabular-nums mt-0.5 text-[12px] text-ink-secondary">
                      {sp.pages} pages
                    </p>
                  </td>
                  <td className="tabular-nums px-4 py-3.5 text-ink-secondary">
                    {sp.release_date || 'Pending Release'}
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11.5px] font-medium ${PAPER_STATUS_BADGE[sp.status]}`}
                    >
                      {sp.status}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => onOpenEditPaper(sp)}
                      className="btn-tactile inline-flex items-center gap-1 rounded-lg border border-hairline bg-surface px-2.5 py-1.5 text-[12px] font-medium text-ink-primary hover:border-brand/40 hover:bg-brand-soft hover:text-brand"
                    >
                      <EditPencil className="h-3.5 w-3.5" />
                      <span>Edit Issue</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </div>
      </ScrollReveal>
    </section>
  );
}
