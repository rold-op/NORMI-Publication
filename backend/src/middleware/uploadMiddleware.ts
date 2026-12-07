import multer from 'multer';
import path from 'node:path';

const MAX_RAW_PORTRAIT_BYTES = 10 * 1024 * 1024; // 10 MB raw limit prior to Sharp 800x800 JPEG compression

export const portraitUploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_RAW_PORTRAIT_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const isValidMime = file.mimetype === 'image/jpeg' || file.mimetype === 'image/jpg';
    const isValidExt = ext === '.jpg' || ext === '.jpeg';

    if (!isValidMime || !isValidExt) {
      const err = new Error('Only .jpg or .jpeg portrait files (image/jpeg) are accepted.');
      (err as Error & { statusCode?: number }).statusCode = 415;
      cb(err);
      return;
    }

    cb(null, true);
  },
});
