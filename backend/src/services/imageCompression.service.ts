import sharp from 'sharp';
import { env } from '../config/env';
import { getSupabaseAdmin } from '../config/supabaseAdmin';

export interface CompressedPortraitResult {
  storagePath: string;
  signedUrl: string | null;
  compressedKb: number;
  originalKb: number;
  width: number;
  height: number;
}

/**
 * Compresses an uploaded portrait via Sharp:
 * - Auto-rotates based on EXIF orientation, then strips EXIF metadata (default Sharp behavior)
 * - Resizes proportionally inside 800x800px without enlarging smaller images
 * - Encodes as 80% mozjpeg JPEG
 * - Uploads to Supabase Storage (`graduation-photos` bucket)
 */
export async function compressAndStorePortrait(
  buffer: Buffer,
  studentId: string,
  recordId: string
): Promise<CompressedPortraitResult> {
  const originalKb = Math.max(1, Math.round(buffer.byteLength / 1024));

  const pipeline = sharp(buffer)
    .rotate()
    .resize(800, 800, {
      fit: 'inside',
      withoutEnlargement: true,
    })
    .jpeg({
      quality: 80,
      mozjpeg: true,
    });

  const { data: optimizedBuffer, info } = await pipeline.toBuffer({
    resolveWithObject: true,
  });

  const compressedKb = Math.max(1, Math.round(optimizedBuffer.byteLength / 1024));
  const storagePath = `portraits/${studentId}/${recordId}.jpg`;

  const supabase = getSupabaseAdmin();
  const { error: uploadError } = await supabase.storage
    .from(env.SUPABASE_STORAGE_BUCKET)
    .upload(storagePath, optimizedBuffer, {
      contentType: 'image/jpeg',
      upsert: true,
      cacheControl: '3600',
    });

  if (uploadError) {
    throw new Error(`Supabase Storage upload failed: ${uploadError.message}`);
  }

  const { data: signedData } = await supabase.storage
    .from(env.SUPABASE_STORAGE_BUCKET)
    .createSignedUrl(storagePath, 60 * 60 * 24 * 7);

  return {
    storagePath,
    signedUrl: signedData?.signedUrl ?? null,
    compressedKb,
    originalKb,
    width: info.width,
    height: info.height,
  };
}
