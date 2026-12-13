import { useEffect, useState } from 'react';
import { Xmark } from 'iconoir-react';
import {
  YEARBOOK_SCOPES,
  YEARBOOK_STATUSES,
  type CreateYearbookPayload,
  type YearbookDTO,
  type YearbookStatus,
} from '@api/contracts/yearbooks.contract';
import { CoverPhotoPicker, type CoverPhotoSelection } from '../common/CoverPhotoPicker';
import { HoverDropdown } from '../common/HoverDropdown';

interface YearbookModalProps {
  editing: YearbookDTO | null;
  open: boolean;
  onClose: () => void;
  onSubmit: (
    payload: CreateYearbookPayload,
    existingId?: string,
    coverSelection?: CoverPhotoSelection
  ) => void;
}

export function YearbookModal({ editing, open, onClose, onSubmit }: YearbookModalProps) {
  const [schoolYear, setSchoolYear] = useState('2025-2026');
  const [title, setTitle] = useState('');
  const [theme, setTheme] = useState('');
  const [scope, setScope] = useState<string>(YEARBOOK_SCOPES[0]);
  const [status, setStatus] = useState<YearbookStatus>('Drafting');
  const [pages, setPages] = useState('240');
  const [editorInChief, setEditorInChief] = useState('');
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
      setSchoolYear(editing.school_year);
      setTitle(editing.title);
      setTheme(editing.theme ?? '');
      setScope(editing.scope);
      setStatus(editing.status);
      setPages(String(editing.pages));
      setEditorInChief(editing.editor_in_chief);
      setCoverSelection({
        blob: null,
        previewUrl: editing.cover_photo_url ?? null,
        removed: false,
      });
    } else {
      setSchoolYear('2025-2026');
      setTitle('');
      setTheme('');
      setScope(YEARBOOK_SCOPES[0]);
      setStatus('Drafting');
      setPages('240');
      setEditorInChief('');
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
    if (!/^\d{4}-\d{4}$/.test(schoolYear.trim())) {
      setErrorMsg('School Year must follow YYYY-YYYY format.');
      return;
    }
    if (!title.trim() || !editorInChief.trim()) {
      setErrorMsg('Volume title and Editor-in-Chief are required.');
      return;
    }
    const pageNum = Number.parseInt(pages, 10);
    if (!Number.isFinite(pageNum) || pageNum <= 0) {
      setErrorMsg('Page count must be a positive integer.');
      return;
    }

    onSubmit(
      {
        school_year: schoolYear.trim(),
        title: title.trim(),
        theme: theme.trim() || null,
        scope,
        status,
        pages: pageNum,
        editor_in_chief: editorInChief.trim(),
        ...(coverSelection.removed ? { cover_photo_url: null } : {}),
      },
      editing?.id,
      coverSelection
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-ink-primary/40" onClick={onClose} />
      <div className="relative z-10 w-full max-w-xl rounded-xl border border-hairline bg-surface shadow-2xl overflow-visible">
        <div className="flex items-center justify-between border-b border-hairline px-5 py-4">
          <h3 className="typo-card-heading">
            {editing ? 'Edit Yearbook Edition' : 'New Yearbook Edition'}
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
              <label className="typo-meta-header mb-1 block">Batch SY *</label>
              <input
                type="text"
                value={schoolYear}
                onChange={(e) => setSchoolYear(e.target.value)}
                placeholder="2025-2026"
                className="tabular-nums w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-[13px] text-ink-primary focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="typo-meta-header mb-1 block">Volume Title *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Luminary 2026: Domus Excellentia"
                className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-[13px] text-ink-primary focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="typo-meta-header mb-1 block">Editorial Theme</label>
            <input
              type="text"
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
              placeholder="Eight decades of NORMI stewardship"
              className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-[13px] text-ink-primary focus:border-brand focus:bg-surface focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="typo-meta-header mb-1 block">Department Scope</label>
              <HoverDropdown
                value={scope}
                options={YEARBOOK_SCOPES.map((s) => ({ value: s, label: s }))}
                onChange={setScope}
              />
            </div>
            <div>
              <label className="typo-meta-header mb-1 block">Production Status</label>
              <HoverDropdown
                value={status}
                options={YEARBOOK_STATUSES.map((s) => ({ value: s, label: s }))}
                onChange={(val) => setStatus(val as YearbookStatus)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="typo-meta-header mb-1 block">Editor-in-Chief *</label>
              <input
                type="text"
                value={editorInChief}
                onChange={(e) => setEditorInChief(e.target.value)}
                className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-[13px] text-ink-primary focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
            <div>
              <label className="typo-meta-header mb-1 block">Target / Final Pages *</label>
              <input
                type="number"
                min={1}
                value={pages}
                onChange={(e) => setPages(e.target.value)}
                className="tabular-nums w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-[13px] text-ink-primary focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
          </div>

          <CoverPhotoPicker
            initialCoverUrl={editing?.cover_photo_url ?? null}
            label="Yearbook Cover Photo (Optional)"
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
              {editing ? 'Update Edition' : 'Create Yearbook'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
