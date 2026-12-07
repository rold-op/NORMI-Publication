import { Camera, EditPencil, Lock, Plus, Xmark } from 'iconoir-react';
import {
  DEPARTMENT_ORDER,
  isGraduatingTier,
  type AcademicRecordDTO,
  type StudentWithRecordsDTO,
} from '@api/contracts/students.contract';
import { UiButton } from '../common/UiButton';

interface ProgressionDrawerProps {
  student: StudentWithRecordsDTO | null;
  onClose: () => void;
  onEditStudent: (student: StudentWithRecordsDTO, record: AcademicRecordDTO) => void;
  onAddNextLevel: (student: StudentWithRecordsDTO) => void;
}

export function ProgressionDrawer({
  student,
  onClose,
  onEditStudent,
  onAddNextLevel,
}: ProgressionDrawerProps) {
  if (!student) return null;

  const sortedRecords = [...student.records].sort(
    (a, b) => DEPARTMENT_ORDER.indexOf(a.department) - DEPARTMENT_ORDER.indexOf(b.department)
  );
  const primaryRecord = sortedRecords[sortedRecords.length - 1];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-ink-primary/40" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Master Alumni & Progression Record"
        className="relative z-10 flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-surface shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4">
          <div>
            <p className="typo-meta-header">Master Alumni &amp; Progression Record</p>
            <h3 className="typo-card-heading mt-0.5">
              {student.first_name} {student.middle_initial ?? ''} {student.last_name}
            </h3>
          </div>
          <UiButton
            variant="subtle"
            size="icon"
            onClick={onClose}
            aria-label="Close modal"
          >
            <Xmark className="h-5 w-5" />
          </UiButton>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 pb-5 pt-1">
          {/* Master Identity Card */}
          <div className="rounded-xl bg-canvas p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1 text-[13px]">
                <p className="font-semibold text-ink-primary">
                  {student.last_name}, {student.first_name} {student.middle_initial ?? ''}
                </p>
                <p className="tabular-nums text-ink-secondary">
                  Mobile: {student.phone_number || 'Not provided'}
                </p>
                <p className="text-ink-secondary">{student.address}</p>
              </div>
              <span className="tabular-nums shrink-0 rounded-full bg-brand-soft px-2.5 py-0.5 text-[11.5px] font-semibold text-brand">
                {sortedRecords.length} {sortedRecords.length === 1 ? 'Stage' : 'Stages'}
              </span>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              {primaryRecord && (
                <UiButton
                  variant="secondary"
                  size="sm"
                  onClick={() => onEditStudent(student, primaryRecord)}
                >
                  <EditPencil className="h-3.5 w-3.5" />
                  <span>Edit Profile</span>
                </UiButton>
              )}
              <UiButton
                variant="primary"
                size="sm"
                onClick={() => onAddNextLevel(student)}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Next Level</span>
              </UiButton>
            </div>
          </div>

          {/* Vertical Chronological Timeline */}
          <div>
            <p className="typo-meta-header mb-3">Academic Progression Timeline</p>
            <div className="relative space-y-4 border-l-2 border-hairline pl-5">
              {sortedRecords.map((rec) => {
                const eligible = isGraduatingTier(rec.department, rec.year_level);
                return (
                  <div
                    key={rec.id}
                    className="relative rounded-xl bg-canvas p-4"
                  >
                    <span
                      aria-hidden="true"
                      className={`absolute -left-[27px] top-5 h-3 w-3 rounded-full border-2 border-surface ${
                        rec.photo_url ? 'bg-brand' : eligible ? 'bg-gold' : 'bg-ink-secondary'
                      }`}
                    />
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[14px] font-semibold text-ink-primary">
                            {rec.department} — {rec.year_level}
                          </span>
                          <span className="tabular-nums rounded bg-canvas px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
                            {rec.department_student_id}
                          </span>
                        </div>
                        <p className="mt-1 text-[12.5px] text-ink-secondary">
                          {rec.course_or_strand || 'General Curriculum'}
                        </p>
                        <p className="tabular-nums mt-1 text-[12px] font-medium text-ink-primary">
                          {rec.school_year_graduated
                            ? `Graduated SY ${rec.school_year_graduated}`
                            : 'Enrollment In Progress'}
                        </p>
                      </div>

                      <div className="flex shrink-0 flex-col items-end gap-2">
                        {eligible ? (
                          rec.photo_url ? (
                            <div className="h-16 w-14 overflow-hidden rounded-lg bg-surface">
                              <img
                                src={rec.photo_url}
                                alt={`${rec.department} portrait`}
                                className="pointer-events-none h-full w-full select-none object-cover"
                              />
                            </div>
                          ) : (
                            <div className="flex h-16 w-14 cursor-default select-none flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-gold bg-gold-soft text-gold-ink">
                              <Camera className="h-4 w-4" />
                              <span className="text-[10px] font-medium">Pending</span>
                            </div>
                          )
                        ) : (
                          <div className="flex h-16 w-14 flex-col items-center justify-center gap-1 rounded-lg border border-hairline bg-canvas text-ink-secondary">
                            <Lock className="h-4 w-4" />
                            <span className="text-[10px] font-medium">Locked</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between pt-2.5 text-[12px]">
                      <span className="tabular-nums text-ink-secondary">
                        {rec.photo_url
                          ? `Compressed JPEG • ${rec.photo_size_kb ?? 0} KB`
                          : eligible
                            ? 'Awaiting graduating JPEG portrait'
                            : 'Portrait reserved for graduating year'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onEditStudent(student, rec)}
                        className="font-medium text-brand hover:underline"
                      >
                        Edit Stage
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
