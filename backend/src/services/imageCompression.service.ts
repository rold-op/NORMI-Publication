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

/**
 * Compresses and stores a Yearbook or School Paper cover photo in Supabase Storage.
 * Max 900x1200px, 82% MozJPEG, stored under `covers/{kind}/{entityId}.jpg`.
 */
export async function compressAndStoreCoverPhoto(
  buffer: Buffer,
  kind: 'yearbooks' | 'school-papers',
  entityId: string
): Promise<CompressedPortraitResult> {
  const originalKb = Math.max(1, Math.round(buffer.byteLength / 1024));

  const { data: optimizedBuffer, info } = await sharp(buffer)
    .rotate()
    .resize(900, 1200, {
      fit: 'inside',
      withoutEnlargement: true,
    })
    .jpeg({
      quality: 82,
      mozjpeg: true,
    })
    .toBuffer({ resolveWithObject: true });

  const compressedKb = Math.max(1, Math.round(optimizedBuffer.byteLength / 1024));
  const storagePath = `covers/${kind}/${entityId}.jpg`;

  const supabase = getSupabaseAdmin();
  const { error: uploadError } = await supabase.storage
    .from(env.SUPABASE_STORAGE_BUCKET)
    .upload(storagePath, optimizedBuffer, {
      contentType: 'image/jpeg',
      upsert: true,
      cacheControl: '3600',
    });

  if (uploadError) {
    throw new Error(`Supabase Storage cover upload failed: ${uploadError.message}`);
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

/**
 * Hydrates relative storage paths in `cover_photo_url` to signed URLs in one batch call.
 */
export async function hydrateCoverSignedUrls<T extends { cover_photo_url?: string | null }>(
  items: T[]
): Promise<T[]> {
  const paths = items
    .map((item) => item.cover_photo_url)
    .filter(
      (url): url is string =>
        Boolean(url) &&
        !url!.startsWith('http://') &&
        !url!.startsWith('https://') &&
        !url!.startsWith('data:')
    );

  if (paths.length === 0) return items;

  const supabase = getSupabaseAdmin();
  const { data } = await supabase.storage
    .from(env.SUPABASE_STORAGE_BUCKET)
    .createSignedUrls(Array.from(new Set(paths)), 60 * 60 * 24 * 7);

  const signedMap = new Map<string, string>();
  for (const entry of data ?? []) {
    if (entry.path && entry.signedUrl) signedMap.set(entry.path, entry.signedUrl);
  }

  return items.map((item) => ({
    ...item,
    cover_photo_url: item.cover_photo_url
      ? signedMap.get(item.cover_photo_url) ?? item.cover_photo_url
      : null,
  }));
}
