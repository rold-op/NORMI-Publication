import { useEffect, useState } from 'react';
import { Xmark } from 'iconoir-react';
import {
  PAPER_CATEGORIES,
  PAPER_STATUSES,
  type CreateSchoolPaperPayload,
  type PaperCategory,
  type PaperStatus,
  type SchoolPaperDTO,
} from '@api/contracts/schoolPapers.contract';
import { CoverPhotoPicker, type CoverPhotoSelection } from '../common/CoverPhotoPicker';
import { DatePicker } from '../common/DatePicker';
import { HoverDropdown } from '../common/HoverDropdown';

interface SchoolPaperModalProps {
  editing: SchoolPaperDTO | null;
  open: boolean;
  onClose: () => void;
  onSubmit: (
    payload: CreateSchoolPaperPayload,
    existingId?: string,
    coverSelection?: CoverPhotoSelection
  ) => void;
}

export function SchoolPaperModal({ editing, open, onClose, onSubmit }: SchoolPaperModalProps) {
  const [volumeIssue, setVolumeIssue] = useState('');
  const [schoolYear, setSchoolYear] = useState('2025-2026');
  const [title, setTitle] = useState('');
  const [headline, setHeadline] = useState('');
  const [category, setCategory] = useState<PaperCategory>('Campus Newspaper');
  const [pages, setPages] = useState('16');
  const [releaseDate, setReleaseDate] = useState('');
  const [managingEditor, setManagingEditor] = useState('');
  const [status, setStatus] = useState<PaperStatus>('Layouting');
  const [coverSelection, setCoverSelection] = useState<CoverPhotoSelection>({
    blob: null,
    previewUrl: null,
    removed: false,
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    if (editing) {
      setVolumeIssue(editing.volume_issue);
      setSchoolYear(editing.school_year);
      setTitle(editing.title);
      setHeadline(editing.headline);
      setCategory(editing.category);
      setPages(String(editing.pages));
      setReleaseDate(editing.release_date ?? '');
      setManagingEditor(editing.managing_editor);
      setStatus(editing.status);
      setCoverSelection({
        blob: null,
        previewUrl: editing.cover_photo_url ?? null,
        removed: false,
      });
    } else {
      setVolumeIssue('');
      setSchoolYear('2025-2026');
      setTitle('');
      setHeadline('');
      setCategory('Campus Newspaper');
      setPages('16');
      setReleaseDate('');
      setManagingEditor('');
      setStatus('Layouting');
      setCoverSelection({
        blob: null,
        previewUrl: null,
        removed: false,
      });
    }
  }, [editing, open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!volumeIssue.trim() || !title.trim() || !headline.trim() || !managingEditor.trim()) {
      setErrorMsg('Volume & issue, title, cover headline, and managing editor are required.');
      return;
    }
    if (!/^\d{4}-\d{4}$/.test(schoolYear.trim())) {
      setErrorMsg('School Year must follow YYYY-YYYY format.');
      return;
    }
    const pageNum = Number.parseInt(pages, 10);
    if (!Number.isFinite(pageNum) || pageNum <= 0) {
      setErrorMsg('Page count must be at least 1.');
      return;
    }

    onSubmit(
      {
        volume_issue: volumeIssue.trim(),
        school_year: schoolYear.trim(),
        title: title.trim(),
        headline: headline.trim(),
        category,
        pages: pageNum,
        release_date: releaseDate.trim() || null,
        managing_editor: managingEditor.trim(),
        status,
        ...(coverSelection.removed ? { cover_photo_url: null } : {}),
      },
      editing?.id,
      coverSelection
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-ink-primary/40" onClick={onClose} />
      <div className="relative z-10 w-full max-w-2xl rounded-xl border border-hairline bg-surface shadow-2xl overflow-visible">
        <div className="flex items-center justify-between border-b border-hairline px-5 py-4">
          <h3 className="typo-card-heading">
            {editing ? 'Edit Periodical Issue' : 'Publish / Log School Paper Issue'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-ink-secondary hover:bg-canvas hover:text-ink-primary"
          >
            <Xmark className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5 overflow-visible">
          {errorMsg && (
            <div className="rounded-lg border border-[#991B1B]/30 bg-[#FEF2F2] px-3 py-2 text-[12.5px] font-medium text-[#991B1B]">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="typo-meta-header mb-1 block">Vol. &amp; Issue *</label>
              <input
                type="text"
                value={volumeIssue}
                onChange={(e) => setVolumeIssue(e.target.value)}
                placeholder="Vol. 43, No. 1"
                className="tabular-nums w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-[13px] text-ink-primary focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
            <div>
              <label className="typo-meta-header mb-1 block">School Year *</label>
              <input
                type="text"
                value={schoolYear}
                onChange={(e) => setSchoolYear(e.target.value)}
                placeholder="2025-2026"
                className="tabular-nums w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-[13px] text-ink-primary focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
            <div>
              <label className="typo-meta-header mb-1 block">Pages *</label>
              <input
                type="number"
                min={1}
                value={pages}
                onChange={(e) => setPages(e.target.value)}
                className="tabular-nums w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-[13px] text-ink-primary focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="typo-meta-header mb-1 block">Publication Format</label>
              <HoverDropdown
                value={category}
                options={PAPER_CATEGORIES.map((c) => ({ value: c, label: c }))}
                onChange={(val) => setCategory(val as PaperCategory)}
              />
            </div>
            <div>
              <label className="typo-meta-header mb-1 block">Editorial Status</label>
              <HoverDropdown
                value={status}
                options={PAPER_STATUSES.map((s) => ({ value: s, label: s }))}
                onChange={(val) => setStatus(val as PaperStatus)}
              />
            </div>
          </div>

          <div>
            <label className="typo-meta-header mb-1 block">Edition Title *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="The Norminian — Commencement Issue"
              className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-[13px] text-ink-primary focus:border-brand focus:bg-surface focus:outline-none"
            />
          </div>

          <div>
            <label className="typo-meta-header mb-1 block">Cover Headline *</label>
            <input
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-[13px] text-ink-primary focus:border-brand focus:bg-surface focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="typo-meta-header mb-1 block">Managing Editor *</label>
              <input
                type="text"
                value={managingEditor}
                onChange={(e) => setManagingEditor(e.target.value)}
                className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-[13px] text-ink-primary focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
            <div>
              <label className="typo-meta-header mb-1 block">Release Date (Optional)</label>
              <DatePicker
                value={releaseDate}
                onChange={setReleaseDate}
                placeholder="Select release date"
              />
            </div>
          </div>

          <CoverPhotoPicker
            initialCoverUrl={editing?.cover_photo_url ?? null}
            label="School Paper Cover Photo (Optional)"
            onChange={setCoverSelection}
          />

          <div className="flex items-center justify-end gap-2.5 border-t border-hairline pt-4">
            <button
              type="button"
              onClick={onClose}
              className="btn-tactile rounded-lg border border-hairline bg-surface px-4 py-2 text-[13.5px] font-medium text-ink-primary hover:bg-canvas"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-tactile rounded-lg bg-brand px-4 py-2 text-[13.5px] font-medium text-white hover:bg-brand-hover"
            >
              {editing ? 'Save Changes' : 'Log Periodical Issue'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
