import { useEffect, useState } from 'react';
import { Xmark } from 'iconoir-react';
import {
  BOARD_ACCOUNT_STATUSES,
  EDITORIAL_DIVISIONS,
  EDITORIAL_ROLE_PRESETS,
  type BoardAccountStatus,
  type CreateBoardMemberPayload,
  type EditorialBoardDTO,
  type EditorialDivision,
  type EditorialRoleName,
} from '@api/contracts/editorialBoard.contract';
import { HoverDropdown } from '../common/HoverDropdown';
import { MorphButton, type MorphButtonStatus } from '../common/MorphButton';
import { UiButton } from '../common/UiButton';

interface BoardMemberModalProps {
  editing: EditorialBoardDTO | null;
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateBoardMemberPayload, existingId?: string) => Promise<void> | void;
}

const ROLE_NAMES = Object.keys(EDITORIAL_ROLE_PRESETS) as EditorialRoleName[];

export function BoardMemberModal({ editing, open, onClose, onSubmit }: BoardMemberModalProps) {
  const [fullName, setFullName] = useState('');
  const [staffId, setStaffId] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<string>('Head Photojournalist');
  const [division, setDivision] = useState<EditorialDivision>('Photojournalism & Archive');
  const [termSy, setTermSy] = useState('2025-2026');
  const [status, setStatus] = useState<BoardAccountStatus>('Active');
  const [canImportCsv, setCanImportCsv] = useState(false);
  const [canUploadPhotos, setCanUploadPhotos] = useState(true);
  const [canPublishEditions, setCanPublishEditions] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [morphStatus, setMorphStatus] = useState<MorphButtonStatus>('idle');

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setMorphStatus('idle');
    if (editing) {
      setFullName(editing.full_name);
      setStaffId(editing.staff_id);
      setEmail(editing.email);
      setRole(editing.role);
      setDivision(editing.division);
      setTermSy(editing.term_sy);
      setStatus(editing.status);
      setCanImportCsv(editing.can_import_csv);
      setCanUploadPhotos(editing.can_upload_photos);
      setCanPublishEditions(editing.can_publish_editions);
      setIsAdmin(editing.is_admin);
    } else {
      const preset = EDITORIAL_ROLE_PRESETS['Head Photojournalist'];
      setFullName('');
      setStaffId('');
      setEmail('');
      setRole(preset.role);
      setDivision(preset.division);
      setTermSy('2025-2026');
      setStatus('Active');
      setCanImportCsv(preset.can_import_csv);
      setCanUploadPhotos(preset.can_upload_photos);
      setCanPublishEditions(preset.can_publish_editions);
      setIsAdmin(preset.is_admin);
    }
  }, [editing, open]);

  if (!open) return null;

  const handleRoleChange = (nextRole: string) => {
    setRole(nextRole);
    const preset = EDITORIAL_ROLE_PRESETS[nextRole as EditorialRoleName];
    if (preset) {
      setDivision(preset.division);
      setCanImportCsv(preset.can_import_csv);
      setCanUploadPhotos(preset.can_upload_photos);
      setCanPublishEditions(preset.can_publish_editions);
      setIsAdmin(preset.is_admin);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !staffId.trim() || !email.trim()) {
      setErrorMsg('Full name, institutional ID, and email are required.');
      return;
    }
    if (!/^\d{4}-\d{4}$/.test(termSy.trim())) {
      setErrorMsg('Term SY must follow YYYY-YYYY format.');
      return;
    }

    setErrorMsg(null);
    setMorphStatus('loading');
    try {
      await onSubmit(
        {
          full_name: fullName.trim(),
          staff_id: staffId.trim(),
          email: email.trim(),
          role,
          division,
          term_sy: termSy.trim(),
          status,
          can_import_csv: canImportCsv,
          can_upload_photos: canUploadPhotos,
          can_publish_editions: canPublishEditions,
          is_admin: isAdmin,
        },
        editing?.id
      );
      setMorphStatus('success');
    } catch (err) {
      setMorphStatus('idle');
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save board member.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-ink-primary/40" onClick={onClose} />
      <div className="relative z-10 w-full max-w-xl rounded-xl border border-hairline bg-surface shadow-2xl overflow-visible">
        <div className="flex items-center justify-between border-b border-hairline px-5 py-4">
          <div>
            <h3 className="typo-card-heading">
              {editing ? 'Update Editorial Permissions' : 'Assign Editorial Board Member'}
            </h3>
            <p className="mt-0.5 text-[12.5px] text-ink-secondary">
              Selecting a role automatically sets the division and recommended permissions.
            </p>
          </div>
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="typo-meta-header mb-1 block">Staff Full Name *</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-[13px] text-ink-primary focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
            <div>
              <label className="typo-meta-header mb-1 block">Institutional ID *</label>
              <input
                type="text"
                value={staffId}
                onChange={(e) => setStaffId(e.target.value)}
                placeholder="NP-EXEC-025"
                className="tabular-nums w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-[13px] text-ink-primary focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="typo-meta-header mb-1 block">NORMI Email *</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="staff@normi.edu.ph"
                className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-[13px] text-ink-primary focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
            <div>
              <label className="typo-meta-header mb-1 block">Term SY *</label>
              <input
                type="text"
                value={termSy}
                onChange={(e) => setTermSy(e.target.value)}
                className="tabular-nums w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-[13px] text-ink-primary focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="typo-meta-header mb-1 block">Editorial Role</label>
              <HoverDropdown
                value={role}
                options={ROLE_NAMES.map((r) => ({ value: r, label: r }))}
                onChange={handleRoleChange}
              />
            </div>
            <div>
              <label className="typo-meta-header mb-1 block">Division</label>
              <HoverDropdown
                value={division}
                options={EDITORIAL_DIVISIONS.map((d) => ({ value: d, label: d }))}
                onChange={(val) => setDivision(val as EditorialDivision)}
              />
            </div>
            <div>
              <label className="typo-meta-header mb-1 block">Account Status</label>
              <HoverDropdown
                value={status}
                options={BOARD_ACCOUNT_STATUSES.map((s) => ({ value: s, label: s }))}
                onChange={(val) => setStatus(val as BoardAccountStatus)}
              />
            </div>
          </div>

          {/* Member Access & Permissions */}
          <div className="rounded-lg border border-hairline bg-canvas p-3.5">
            <p className="typo-meta-header mb-2.5">Member Access &amp; Permissions</p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <label className="flex cursor-pointer items-center gap-2 text-[13px] text-ink-primary">
                <input
                  type="checkbox"
                  checked={isAdmin}
                  onChange={(e) => setIsAdmin(e.target.checked)}
                  className="h-4 w-4 accent-[#16542B]"
                />
                <span>Full Admin (Manage Board &amp; Deletes)</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-[13px] text-ink-primary">
                <input
                  type="checkbox"
                  checked={canImportCsv}
                  onChange={(e) => setCanImportCsv(e.target.checked)}
                  className="h-4 w-4 accent-[#16542B]"
                />
                <span>Manage Students &amp; CSV Import</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-[13px] text-ink-primary">
                <input
                  type="checkbox"
                  checked={canUploadPhotos}
                  onChange={(e) => setCanUploadPhotos(e.target.checked)}
                  className="h-4 w-4 accent-[#16542B]"
                />
                <span>Upload Graduating Portraits</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-[13px] text-ink-primary">
                <input
                  type="checkbox"
                  checked={canPublishEditions}
                  onChange={(e) => setCanPublishEditions(e.target.checked)}
                  className="h-4 w-4 accent-[#16542B]"
                />
                <span>Publish Yearbooks &amp; School Papers</span>
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-hairline pt-4">
            <UiButton
              type="button"
              variant="secondary"
              size="md"
              disabled={morphStatus !== 'idle'}
              onClick={onClose}
            >
              Cancel
            </UiButton>
            <MorphButton
              type="submit"
              status={morphStatus}
              idleLabel={editing ? 'Save Permissions' : 'Assign Member'}
              successLabel={editing ? 'Saved' : 'Assigned'}
            />
          </div>
        </form>
      </div>
    </div>
  );
}
