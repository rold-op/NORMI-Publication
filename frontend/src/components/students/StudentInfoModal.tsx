import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle, Lock, WarningTriangle, Xmark } from 'iconoir-react';
import {
  ALUMNI_ARCHIVE_DEPARTMENTS,
  DEPARTMENT_ORDER,
  isGraduatingTier,
  type AcademicRecordDTO,
  type StudentWithRecordsDTO,
} from '@api/contracts/students.contract';
import { EDITORIAL_EASE } from '../motion/MotionPrimitives';
import { UiButton } from '../common/UiButton';

interface StudentInfoModalProps {
  target: { student: StudentWithRecordsDTO; record: AcademicRecordDTO } | null;
  onClose: () => void;
  onToggleVerify?: (
    student: StudentWithRecordsDTO,
    record: AcademicRecordDTO,
    nextVerified: boolean
  ) => Promise<void> | void;
}

export function StudentInfoModal({
  target,
  onClose,
  onToggleVerify,
}: StudentInfoModalProps) {
  const [isUpdatingVerify, setIsUpdatingVerify] = useState(false);

  const canArchiveDept = target
    ? ALUMNI_ARCHIVE_DEPARTMENTS.includes(target.record.department)
    : false;
  const hasPortrait = Boolean(target?.record.photo_url && target.record.photo_url.trim().length > 0);
  const isVerified = Boolean(target?.record.is_verified);

  const handleVerifyClick = async () => {
    if (!target || !onToggleVerify || isUpdatingVerify) return;
    if (!isVerified && !hasPortrait) return;
    setIsUpdatingVerify(true);
    try {
      await onToggleVerify(target.student, target.record, !isVerified);
    } finally {
      setIsUpdatingVerify(false);
    }
  };
  return (
    <AnimatePresence>
      {target && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="student-info-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: EDITORIAL_EASE }}
            className="fixed inset-0 bg-ink-primary/40"
            onClick={onClose}
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
            className="relative z-10 w-full max-w-2xl overflow-hidden rounded-2xl border border-hairline bg-surface shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-hairline px-6 py-4">
              <div>
                <p className="typo-meta-header">Student Archival Profile</p>
                <h3 id="student-info-modal-title" className="typo-card-heading mt-0.5">
                  {target.student.last_name}, {target.student.first_name}{' '}
                  {target.student.middle_initial ?? ''}
                </h3>
              </div>
              <UiButton
                variant="subtle"
                size="icon"
                onClick={onClose}
                aria-label="Close modal"
              >
                <Xmark className="h-4 w-4" />
              </UiButton>
            </div>

            {/* Body */}
            <div className="space-y-5 p-6">
              {/* Top Identity + Portrait Summary */}
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                <div className="flex h-44 w-36 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#F6F8F6]">
                  {target.record.photo_url ? (
                    <img
                      src={target.record.photo_url}
                      alt={`${target.student.first_name} ${target.student.last_name}`}
                      className="pointer-events-none h-full w-full select-none object-cover"
                    />
                  ) : !isGraduatingTier(target.record.department, target.record.year_level) ? (
                    <div className="flex flex-col items-center gap-1 text-ink-secondary">
                      <Lock className="h-5 w-5" />
                      <span className="text-[10.5px] font-medium">Locked</span>
                    </div>
                  ) : (
                    <span className="px-2 text-center text-[11px] font-medium text-gold-ink">
                      Portrait Pending
                    </span>
                  )}
                </div>

                <div className="grid flex-1 grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div className="rounded-xl border border-hairline bg-canvas px-3.5 py-2.5">
                    <p className="typo-meta-header">Full Name</p>
                    <p className="mt-1 text-[13.5px] font-semibold text-ink-primary">
                      {target.student.first_name} {target.student.middle_initial ?? ''}{' '}
                      {target.student.last_name}
                    </p>
                  </div>

                  <div className="rounded-xl border border-hairline bg-canvas px-3.5 py-2.5">
                    <p className="typo-meta-header">Department Student ID</p>
                    <p className="tabular-nums mt-1 text-[13.5px] font-semibold text-ink-primary">
                      {target.record.department_student_id}
                    </p>
                  </div>

                  <div className="rounded-xl border border-hairline bg-canvas px-3.5 py-2.5">
                    <p className="typo-meta-header">Department &amp; Year Level</p>
                    <p className="mt-1 text-[13px] font-medium text-ink-primary">
                      {target.record.department} • {target.record.year_level}
                    </p>
                  </div>

                  <div className="rounded-xl border border-hairline bg-canvas px-3.5 py-2.5">
                    <p className="typo-meta-header">SY Graduated</p>
                    <p className="tabular-nums mt-1 text-[13px] font-medium text-ink-primary">
                      {target.record.school_year_graduated
                        ? `SY ${target.record.school_year_graduated}`
                        : 'In Progress'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Academic & Contact Details */}
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div className="rounded-xl border border-hairline bg-canvas px-3.5 py-2.5">
                  <p className="typo-meta-header">Course / Strand</p>
                  <p className="mt-1 text-[13px] font-medium text-ink-primary">
                    {target.record.course_or_strand || 'General Curriculum'}
                  </p>
                </div>

                <div className="rounded-xl border border-hairline bg-canvas px-3.5 py-2.5">
                  <p className="typo-meta-header">Section</p>
                  <p className="mt-1 text-[13px] font-medium text-ink-primary">
                    {target.record.section || 'Not Assigned'}
                  </p>
                </div>

                <div className="rounded-xl border border-hairline bg-canvas px-3.5 py-2.5">
                  <p className="typo-meta-header">Gender</p>
                  <p className="mt-1 text-[13px] font-medium text-ink-primary">
                    {target.student.gender || 'Not specified'}
                  </p>
                </div>

                <div className="rounded-xl border border-hairline bg-canvas px-3.5 py-2.5">
                  <p className="typo-meta-header">Mobile Number</p>
                  <p className="tabular-nums mt-1 text-[13px] font-medium text-ink-primary">
                    {target.student.phone_number || 'Not provided'}
                  </p>
                </div>

                <div className="rounded-xl border border-hairline bg-canvas px-3.5 py-2.5 sm:col-span-2">
                  <p className="typo-meta-header">Portrait Status</p>
                  <p className="tabular-nums mt-1 text-[13px] font-medium text-ink-primary">
                    {!isGraduatingTier(target.record.department, target.record.year_level)
                      ? 'Locked (Non-Graduating Tier)'
                      : target.record.photo_url
                        ? `Compressed JPEG • ${target.record.photo_size_kb ?? 0} KB`
                        : 'Pending Graduating Upload'}
                  </p>
                </div>

                <div className="rounded-xl border border-hairline bg-canvas px-3.5 py-2.5 sm:col-span-2">
                  <p className="typo-meta-header">Residential Address</p>
                  <p className="mt-1 text-[13px] font-medium text-ink-primary">
                    {target.student.address}
                  </p>
                </div>
              </div>

              {/* Alumni Archive Verification Gate */}
              {canArchiveDept && onToggleVerify && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#EDF4EF] px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {isVerified && hasPortrait ? (
                        <CheckCircle className="h-4 w-4 shrink-0 text-brand" />
                      ) : (
                        <WarningTriangle className="h-4 w-4 shrink-0 text-gold-ink" />
                      )}
                      <p className="text-[12.5px] font-semibold text-ink-primary">
                        {isVerified && hasPortrait
                          ? 'Verified in Alumni Archive'
                          : 'Pending Alumni Archive Verification'}
                      </p>
                    </div>
                    <p className="mt-0.5 text-[11.5px] text-ink-secondary">
                      {isVerified && hasPortrait
                        ? target.record.verified_at
                          ? `Verified on ${new Date(target.record.verified_at).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}`
                          : 'Included in the official Alumni Archive & exports.'
                        : !hasPortrait
                          ? 'Upload a graduating portrait photo first to enable Alumni Archive verification.'
                          : 'Portrait uploaded. Click verify to publish this graduate to the Alumni Archive.'}
                    </p>
                  </div>
                  <UiButton
                    variant={isVerified ? 'secondary' : 'primary'}
                    size="sm"
                    disabled={isUpdatingVerify || (!isVerified && !hasPortrait)}
                    onClick={() => void handleVerifyClick()}
                  >
                    {isUpdatingVerify
                      ? 'Updating...'
                      : isVerified
                        ? 'Revoke Verification'
                        : 'Verify for Alumni Archive'}
                  </UiButton>
                </div>
              )}

              {/* Recorded Academic Levels */}
              <div>
                <p className="typo-meta-header mb-2">
                  Archived Academic Levels ({target.student.records.length})
                </p>
                <div className="flex flex-wrap gap-2">
                  {[...target.student.records]
                    .sort(
                      (a, b) =>
                        DEPARTMENT_ORDER.indexOf(a.department) -
                        DEPARTMENT_ORDER.indexOf(b.department)
                    )
                    .map((rec) => (
                      <span
                        key={rec.id}
                        className={`tabular-nums rounded-full px-3 py-1 text-[11.5px] font-medium ${
                          rec.id === target.record.id
                            ? 'bg-brand text-white'
                            : 'border border-hairline bg-canvas text-ink-secondary'
                        }`}
                      >
                        {rec.department} ({rec.year_level}) • {rec.department_student_id}
                      </span>
                    ))}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
