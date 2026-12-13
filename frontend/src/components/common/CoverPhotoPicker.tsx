import { useEffect, useRef, useState } from 'react';
import { MediaImagePlus, Trash, Upload } from 'iconoir-react';
import { UiButton } from './UiButton';

export interface CoverPhotoSelection {
  blob: Blob | null;
  previewUrl: string | null;
  removed: boolean;
}

interface CoverPhotoPickerProps {
  initialCoverUrl?: string | null;
  label?: string;
  helperText?: string;
  onChange: (selection: CoverPhotoSelection) => void;
}

const MAX_COVER_WIDTH = 900;
const MAX_COVER_HEIGHT = 1200;
const MAX_RAW_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

async function compressCoverToJpeg(file: File): Promise<{ blob: Blob; dataUrl: string; kb: number }> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(
      1,
      MAX_COVER_WIDTH / bitmap.width,
      MAX_COVER_HEIGHT / bitmap.height
    );
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Unable to initialize canvas for cover image.');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Failed to encode cover JPEG.'))),
        'image/jpeg',
        0.82
      );
    });

    return {
      blob,
      dataUrl,
      kb: Math.max(1, Math.round(blob.size / 1024)),
    };
  } finally {
    bitmap.close();
  }
}

export function CoverPhotoPicker({
  initialCoverUrl,
  label = 'Document Cover Photo (Optional)',
  helperText = 'JPG, PNG, or WebP • Auto-optimized to 900×1200px JPEG',
  onChange,
}: CoverPhotoPickerProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(initialCoverUrl ?? null);
  const [compressedKb, setCompressedKb] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setPreviewUrl(initialCoverUrl ?? null);
    setCompressedKb(null);
    setError(null);
  }, [initialCoverUrl]);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);

    const validTypes = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
    if (!validTypes.has(file.type)) {
      setError('Please upload a JPG, PNG, or WebP image file.');
      return;
    }
    if (file.size > MAX_RAW_SIZE_BYTES) {
      setError('Cover image must be 10 MB or smaller.');
      return;
    }

    setIsProcessing(true);
    try {
      const result = await compressCoverToJpeg(file);
      setPreviewUrl(result.dataUrl);
      setCompressedKb(result.kb);
      onChange({
        blob: result.blob,
        previewUrl: result.dataUrl,
        removed: false,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process cover image.');
    } finally {
      setIsProcessing(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleRemove = () => {
    setPreviewUrl(null);
    setCompressedKb(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = '';
    onChange({
      blob: null,
      previewUrl: null,
      removed: true,
    });
  };

  return (
    <div>
      <label className="typo-meta-header mb-1.5 block">{label}</label>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          void handleFile(e.dataTransfer.files?.[0]);
        }}
        className={`flex items-center gap-4 rounded-xl p-3 transition-colors ${
          isDragging ? 'bg-brand-soft ring-2 ring-brand/30' : 'bg-[#EDF4EF]'
        }`}
      >
        {/* Live 3:4 Cover Thumbnail */}
        <div className="relative flex aspect-[3/4] w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface shadow-sm">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt="Document cover preview"
              className="h-full w-full object-cover"
            />
          ) : (
            <MediaImagePlus className="h-6 w-6 text-ink-secondary/70" />
          )}
        </div>

        {/* Upload / Replace Controls */}
        <div className="min-w-0 flex-1">
          <p className="text-[12.5px] font-semibold text-ink-primary">
            {isProcessing
              ? 'Optimizing cover photo...'
              : previewUrl
                ? compressedKb
                  ? `Cover ready (${compressedKb} KB JPEG)`
                  : 'Cover photo attached'
                : 'Drag & drop a cover photo, or browse'}
          </p>
          <p className="mt-0.5 text-[11.5px] text-ink-secondary">{helperText}</p>
          {error && <p className="mt-1 text-[11.5px] font-medium text-[#991B1B]">{error}</p>}

          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <UiButton
              type="button"
              variant="secondary"
              size="sm"
              disabled={isProcessing}
              onClick={() => inputRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{previewUrl ? 'Change Cover' : 'Upload Cover'}</span>
            </UiButton>
            {previewUrl && (
              <UiButton
                type="button"
                variant="subtle"
                size="sm"
                disabled={isProcessing}
                onClick={handleRemove}
              >
                <Trash className="h-3.5 w-3.5" />
                <span>Remove</span>
              </UiButton>
            )}
          </div>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => void handleFile(e.target.files?.[0])}
          className="hidden"
        />
      </div>
    </div>
  );
}
