import { useEffect, useState } from 'react';
import { BookStack, CheckCircle, JournalPage, ShieldCheck, User, WarningTriangle, Xmark } from 'iconoir-react';
import type {
  ClaimItemType,
  ClaimVerificationMethod,
  CreateClaimPayload,
} from '@api/contracts/claiming.contract';
import type { AcademicRecordDTO, StudentWithRecordsDTO } from '@api/contracts/students.contract';
import { MorphButton, type MorphButtonStatus } from '../common/MorphButton';
import { UiButton } from '../common/UiButton';

export interface ClaimApprovalTarget {
  student: StudentWithRecordsDTO;
  record: AcademicRecordDTO;
  verificationMethod: ClaimVerificationMethod;
}

interface ClaimApprovalModalProps {
  target: ClaimApprovalTarget | null;
  actorName: string;
  actorStaffId: string | null;
  onClose: () => void;
  onApproveClaim: (payload: CreateClaimPayload) => Promise<void>;
  onBindRfid?: (studentId: string, rfidUid: string) => Promise<void>;
}

function formatClaimedDate(iso: string | null | undefined): string {
  if (!iso) return 'Previously';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Previously';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function ClaimApprovalModal({
  target,
  actorName,
  actorStaffId,
  onClose,
  onApproveClaim,
  onBindRfid,
}: ClaimApprovalModalProps) {
  const [selectYearbook, setSelectYearbook] = useState(false);
  const [selectPapers, setSelectPapers] = useState(false);
  const [remarks, setRemarks] = useState('');
  const [rfidInput, setRfidInput] = useState('');
  const [rfidSaving, setRfidSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [morphStatus, setMorphStatus] = useState<MorphButtonStatus>('idle');

  useEffect(() => {
    if (!target) return;
    setErrorMsg(null);
    setRemarks('');
    setRfidInput(target.student.rfid_uid ?? '');
    setMorphStatus('idle');
    setSelectYearbook(!target.record.yearbook_claimed);
    setSelectPapers(!target.record.school_papers_claimed);
  }, [target]);

  if (!target) return null;

  const { student, record, verificationMethod } = target;
  const fullName = [student.first_name, student.middle_initial, student.last_name]
    .filter(Boolean)
    .join(' ')
    .trim();

  const yearbookClaimed = Boolean(record.yearbook_claimed);
  const papersClaimed = Boolean(record.school_papers_claimed);
  const nothingAvailable = yearbookClaimed && papersClaimed;
  const canSubmit = (selectYearbook && !yearbookClaimed) || (selectPapers && !papersClaimed);

  const handleBindRfid = async () => {
    if (!onBindRfid || !rfidInput.trim() || rfidSaving) return;
    setErrorMsg(null);
    setRfidSaving(true);
    try {
      await onBindRfid(student.id, rfidInput.trim());
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to bind RFID UID.');
    } finally {
      setRfidSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || morphStatus !== 'idle') return;
    setErrorMsg(null);

    const itemType: ClaimItemType =
      selectYearbook && selectPapers ? 'both' : selectYearbook ? 'yearbook' : 'school_papers';

    setMorphStatus('loading');
    try {
      await onApproveClaim({
        student_id: student.id,
        record_id: record.id,
        institutional_student_id: record.department_student_id,
        student_full_name: fullName,
        department: record.department,
        course_or_strand: record.course_or_strand,
        school_year: record.school_year_graduated,
        item_type: itemType,
        verification_method: verificationMethod,
        approved_by_staff_id: actorStaffId,
        approved_by_name: actorName,
        remarks: remarks.trim() || null,
      });
      setMorphStatus('success');
      window.setTimeout(() => {
        onClose();
      }, 320);
    } catch (err) {
      setMorphStatus('idle');
      setErrorMsg(err instanceof Error ? err.message : 'Unable to record claim.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="claim-approval-modal-title"
    >
      <div
        className="fixed inset-0 bg-ink-primary/45"
        onClick={() => {
          if (morphStatus === 'idle') onClose();
        }}
      />

      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-xl overflow-hidden rounded-2xl bg-[#FFFFFF] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <p className="typo-meta-header">Physical Release Verification</p>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${
                  verificationMethod === 'rfid_tap'
                    ? 'bg-brand-soft text-brand'
                    : 'bg-gold-soft text-gold-ink'
                }`}
              >
                {verificationMethod === 'rfid_tap' ? 'RFID Tap' : 'Manual Name Search'}
              </span>
            </div>
            <h3 id="claim-approval-modal-title" className="typo-card-heading mt-0.5">
              Confirm Claim &amp; Staff Approval
            </h3>
          </div>
          <UiButton
            variant="subtle"
            size="icon"
            disabled={morphStatus !== 'idle'}
            onClick={onClose}
            aria-label="Close approval modal"
          >
            <Xmark className="h-4 w-4" />
          </UiButton>
        </div>

        <div className="space-y-4 px-6 pb-5">
          {errorMsg && (
            <div className="flex items-start gap-2 rounded-[12px] bg-[#FEF2F2] px-3.5 py-2.5 text-[12.5px] font-medium text-[#991B1B]">
              <WarningTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Student Identity Summary */}
          <div className="flex items-center gap-4 rounded-2xl bg-[#F6F9F7] p-4">
            <div className="flex h-24 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#EDF4EF]">
              {record.photo_url ? (
                <img
                  src={record.photo_url}
                  alt={fullName}
                  className="pointer-events-none h-full w-full select-none object-cover"
                />
              ) : (
                <User className="h-7 w-7 text-ink-secondary/60" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <h4 className="truncate text-[16px] font-bold text-ink-primary">{fullName}</h4>
              <p className="tabular-nums mt-0.5 text-[12.5px] font-semibold text-brand">
                ID: {record.department_student_id}
              </p>
              <p className="mt-1 truncate text-[12.5px] text-ink-secondary">
                {record.department} • {record.year_level}
                {record.course_or_strand ? ` • ${record.course_or_strand}` : ''}
              </p>
              <p className="tabular-nums mt-0.5 text-[12px] text-ink-secondary">
                {record.school_year_graduated ? `SY ${record.school_year_graduated}` : 'In Progress'}
                {student.rfid_uid ? ` • RFID: ${student.rfid_uid}` : ''}
              </p>
            </div>
          </div>

          {/* Optional Quick RFID Registration if not yet linked */}
          {!student.rfid_uid && onBindRfid && (
            <div className="flex items-center gap-2 rounded-xl bg-[#EDF4EF] px-3.5 py-2">
              <input
                type="text"
                value={rfidInput}
                onChange={(e) => setRfidInput(e.target.value)}
                placeholder="Optional: Tap or enter RFID UID to link this student..."
                className="min-w-0 flex-1 bg-transparent text-[12.5px] font-medium text-ink-primary placeholder:font-normal placeholder:text-ink-secondary/80 focus:outline-none"
              />
              <UiButton
                variant="secondary"
                size="sm"
                disabled={!rfidInput.trim() || rfidSaving}
                onClick={() => void handleBindRfid()}
              >
                {rfidSaving ? 'Linking...' : 'Link RFID'}
              </UiButton>
            </div>
          )}

          {/* Item Selection Checkboxes */}
          <div>
            <p className="typo-meta-header mb-2">Select Item(s) to Release</p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {/* Yearbook */}
              <label
                className={`flex items-start gap-3 rounded-xl p-3.5 transition-colors ${
                  yearbookClaimed
                    ? 'cursor-not-allowed bg-[#F6F8F6] opacity-75'
                    : selectYearbook
                      ? 'cursor-pointer bg-[#E3F1E7]'
                      : 'cursor-pointer bg-[#EDF4EF] hover:bg-[#E4EFE8]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={!yearbookClaimed && selectYearbook}
                  disabled={yearbookClaimed}
                  onChange={(e) => setSelectYearbook(e.target.checked)}
                  className="mt-0.5 h-4 w-4 cursor-pointer rounded accent-[#17582D] disabled:cursor-not-allowed"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <BookStack className="h-4 w-4 shrink-0 text-brand" />
                    <span className="text-[13.5px] font-semibold text-ink-primary">Yearbook</span>
                  </div>
                  {yearbookClaimed ? (
                    <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand">
                      <CheckCircle className="h-3 w-3" />
                      Already Claimed on {formatClaimedDate(record.yearbook_claimed_at)}
                    </span>
                  ) : (
                    <span className="mt-1 inline-block rounded-full bg-gold-soft px-2 py-0.5 text-[11px] font-semibold text-gold-ink">
                      Unclaimed
                    </span>
                  )}
                </div>
              </label>

              {/* School Papers */}
              <label
                className={`flex items-start gap-3 rounded-xl p-3.5 transition-colors ${
                  papersClaimed
                    ? 'cursor-not-allowed bg-[#F6F8F6] opacity-75'
                    : selectPapers
                      ? 'cursor-pointer bg-[#E3F1E7]'
                      : 'cursor-pointer bg-[#EDF4EF] hover:bg-[#E4EFE8]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={!papersClaimed && selectPapers}
                  disabled={papersClaimed}
                  onChange={(e) => setSelectPapers(e.target.checked)}
                  className="mt-0.5 h-4 w-4 cursor-pointer rounded accent-[#17582D] disabled:cursor-not-allowed"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <JournalPage className="h-4 w-4 shrink-0 text-brand" />
                    <span className="text-[13.5px] font-semibold text-ink-primary">
                      School Papers
                    </span>
                  </div>
                  {papersClaimed ? (
                    <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand">
                      <CheckCircle className="h-3 w-3" />
                      Already Claimed on {formatClaimedDate(record.school_papers_claimed_at)}
                    </span>
                  ) : (
                    <span className="mt-1 inline-block rounded-full bg-gold-soft px-2 py-0.5 text-[11px] font-semibold text-gold-ink">
                      Unclaimed
                    </span>
                  )}
                </div>
              </label>
            </div>
          </div>

          {/* Staff Approval & Remarks */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-[#F6F9F7] px-3.5 py-2.5">
              <p className="typo-meta-header">Approved By (Staff)</p>
              <p className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold text-ink-primary">
                <ShieldCheck className="h-4 w-4 shrink-0 text-brand" />
                <span className="truncate">{actorName}</span>
              </p>
            </div>

            <div>
              <label className="typo-meta-header mb-1 block">Remarks / Notes (Optional)</label>
              <input
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="e.g., Claimed via representative"
                className="h-[42px] w-full rounded-[12px] bg-[#EDF4EF] px-3 text-[13px] font-medium text-ink-primary placeholder:font-normal placeholder:text-ink-secondary/80 focus:bg-[#E4EFE8] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2.5 px-6 py-4">
          <UiButton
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
            disabled={nothingAvailable || !canSubmit}
            idleLabel={nothingAvailable ? 'All Items Claimed' : 'Approve & Record Claim'}
            successLabel="Claim Recorded"
          />
        </div>
      </form>
    </div>
  );
}
