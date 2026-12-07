import { useState } from 'react';

export interface CompressedPortraitOutput {
  dataUrl: string;
  blob: Blob;
  originalKb: number;
  compressedKb: number;
  width: number;
  height: number;
  fileName: string;
}

const MAX_DIMENSION = 800;
const JPEG_QUALITY = 0.8;

export function isStrictJpegFile(file: File): boolean {
  const name = file.name.toLowerCase();
  const validExt = name.endsWith('.jpg') || name.endsWith('.jpeg');
  const validMime = file.type === 'image/jpeg' || file.type === 'image/jpg';
  return validExt && validMime;
}

export function useJpegCompressor() {
  const [isCompressing, setIsCompressing] = useState(false);

  async function compressJpeg(file: File): Promise<CompressedPortraitOutput> {
    if (!isStrictJpegFile(file)) {
      throw new Error('Invalid image format. Only .jpg or .jpeg (image/jpeg) files are accepted.');
    }

    setIsCompressing(true);
    try {
      const originalKb = Math.max(1, Math.round(file.size / 1024));
      const objectUrl = URL.createObjectURL(file);

      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Unable to decode JPEG image.'));
        el.src = objectUrl;
      });

      URL.revokeObjectURL(objectUrl);

      let targetWidth = img.naturalWidth;
      let targetHeight = img.naturalHeight;

      if (targetWidth > MAX_DIMENSION || targetHeight > MAX_DIMENSION) {
        const ratio = Math.min(MAX_DIMENSION / targetWidth, MAX_DIMENSION / targetHeight);
        targetWidth = Math.max(1, Math.round(targetWidth * ratio));
        targetHeight = Math.max(1, Math.round(targetHeight * ratio));
      }

      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Canvas 2D context is unavailable.');
      }

      ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

      const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (result) => {
            if (!result) reject(new Error('JPEG compression failed.'));
            else resolve(result);
          },
          'image/jpeg',
          JPEG_QUALITY
        );
      });

      const compressedKb = Math.max(1, Math.round(blob.size / 1024));

      return {
        dataUrl,
        blob,
        originalKb,
        compressedKb,
        width: targetWidth,
        height: targetHeight,
        fileName: file.name,
      };
    } finally {
      setIsCompressing(false);
    }
  }

  return {
    isCompressing,
    compressJpeg,
  };
}
