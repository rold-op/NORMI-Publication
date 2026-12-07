import { useEffect, useState } from 'react';
import { Camera, Upload, Xmark } from 'iconoir-react';
import type { AcademicRecordDTO, StudentWithRecordsDTO } from '@api/contracts/students.contract';
import { useJpegCompressor, type CompressedPortraitOutput } from '../../hooks/useJpegCompressor';

interface PortraitUploadModalProps {
  target: { student: StudentWithRecordsDTO; record: AcademicRecordDTO } | null;
  onClose: () => void;
  onSavePortrait: (recordId: string, output: CompressedPortraitOutput) => void;
  onErrorToast: (title: string, message: string) => void;
}

export function PortraitUploadModal({
  target,
  onClose,
  onSavePortrait,
  onErrorToast,
}: PortraitUploadModalProps) {
  const { isCompressing, compressJpeg } = useJpegCompressor();
  const [preview, setPreview] = useState<CompressedPortraitOutput | null>(null);

  useEffect(() => {
    setPreview(null);
  }, [target]);

  if (!target) return null;

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const output = await compressJpeg(file);
      setPreview(output);
    } catch (err) {
      onErrorToast(
        'Portrait Rejected',
        err instanceof Error ? err.message : 'Only .jpg/.jpeg files are accepted.'
      );
    }
  };

  const savingsPct =
    preview && preview.originalKb > 0
      ? Math.max(0, Math.round(((preview.originalKb - preview.compressedKb) / preview.originalKb) * 100))
      : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-ink-primary/40" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg rounded-xl border border-hairline bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-hairline px-5 py-4">
          <div>
            <h3 className="typo-card-heading">Graduating Portrait Upload (.JPG / .JPEG)</h3>
            <p className="tabular-nums mt-0.5 text-[12.5px] text-ink-secondary">
              {target.student.first_name} {target.student.last_name} • {target.record.department_student_id} ({target.record.department} — {target.record.year_level})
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

        <div className="space-y-4 p-5">
          <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-hairline bg-canvas p-5 text-center sm:flex-row sm:text-left">
            <div className="flex h-36 w-28 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-hairline bg-surface">
              {preview ? (
                <img
                  src={preview.dataUrl}
                  alt="Compressed portrait preview"
                  className="h-full w-full object-cover"
                />
              ) : target.record.photo_url ? (
                <img
                  src={target.record.photo_url}
                  alt="Current archived portrait"
                  className="h-full w-full object-cover"
                />
              ) : (
                <Camera className="h-7 w-7 text-ink-secondary" />
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-2.5">
              <p className="text-[13px] font-semibold text-ink-primary">
                Automatic Client-Side Canvas Compression
              </p>
              <p className="text-[12px] leading-relaxed text-ink-secondary">
                Accepts strictly <span className="font-medium text-ink-primary">.jpg / .jpeg</span>. Scales proportionally inside{' '}
                <span className="tabular-nums font-medium text-ink-primary">800×800px</span> at{' '}
                <span className="tabular-nums font-medium text-ink-primary">80%</span> JPEG quality.
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <label className="btn-tactile inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-[12.5px] font-medium text-white hover:bg-brand-hover">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{isCompressing ? 'Compressing...' : 'Select .JPG / .JPEG'}</span>
                  <input
                    type="file"
                    accept=".jpg,.jpeg,image/jpeg"
                    className="hidden"
                    onChange={(e) => handleFile(e.target.files?.[0])}
                  />
                </label>
              </div>
            </div>
          </div>

          {preview && (
            <div className="grid grid-cols-3 gap-3 rounded-lg border border-hairline bg-brand-soft/60 p-3 text-center">
              <div>
                <p className="typo-meta-header">Original → Compressed</p>
                <p className="tabular-nums mt-1 text-[13px] font-semibold text-ink-primary">
                  {preview.originalKb} KB → {preview.compressedKb} KB
                </p>
              </div>
              <div>
                <p className="typo-meta-header">Size Reduction</p>
                <p className="tabular-nums mt-1 text-[13px] font-semibold text-brand">
                  -{savingsPct}% saved
                </p>
              </div>
              <div>
                <p className="typo-meta-header">Dimensions</p>
                <p className="tabular-nums mt-1 text-[13px] font-semibold text-ink-primary">
                  {preview.width}×{preview.height}px
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-hairline px-5 py-4">
          <button
            type="button"
            onClick={onClose}
            className="btn-tactile rounded-lg border border-hairline bg-surface px-4 py-2 text-[13.5px] font-medium text-ink-primary hover:bg-canvas"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!preview}
            onClick={() => {
              if (!preview) return;
              onSavePortrait(target.record.id, preview);
            }}
            className="btn-tactile rounded-lg bg-brand px-4 py-2 text-[13.5px] font-medium text-white hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            Save Compressed Portrait
          </button>
        </div>
      </div>
    </div>
  );
}
