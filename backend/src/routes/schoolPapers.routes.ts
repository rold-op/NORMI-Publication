import { Router, type Response } from 'express';
import {
  createSchoolPaperSchema,
  updateSchoolPaperSchema,
} from '../../../api/validators/zodSchemas';
import { SCHOOL_PAPER_COLUMNS } from '../config/dbColumns';
import { getSupabaseAdmin } from '../config/supabaseAdmin';
import { authMiddleware, type AuthenticatedRequest } from '../middleware/authMiddleware';
import { requirePermission } from '../middleware/rbacGuard';
import { hasValidImageMagicBytes, validateUuidParams } from '../middleware/securityMiddleware';
import { coverUploadMiddleware } from '../middleware/uploadMiddleware';
import { recordAuditLog } from '../services/auditLog.service';
import {
  compressAndStoreCoverPhoto,
  hydrateCoverSignedUrls,
} from '../services/imageCompression.service';

export const schoolPapersRouter = Router();

schoolPapersRouter.use(authMiddleware);

schoolPapersRouter.get('/', async (_req: AuthenticatedRequest, res: Response, next) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('school_papers')
      .select(SCHOOL_PAPER_COLUMNS)
      .order('created_at', { ascending: false });

    if (error) throw new Error(error.message);
    const hydrated = await hydrateCoverSignedUrls(data ?? []);
    res.json({ schoolPapers: hydrated });
  } catch (err) {
    next(err);
  }
});

schoolPapersRouter.post(
  '/',
  requirePermission('can_publish_editions'),
  async (req: AuthenticatedRequest, res: Response, next) => {
    try {
      const parsed = createSchoolPaperSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid school paper payload' });
        return;
      }

      const payload = {
        ...parsed.data,
        release_date: parsed.data.release_date || null,
      };

      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase
        .from('school_papers')
        .insert(payload)
        .select(SCHOOL_PAPER_COLUMNS)
        .single();

      if (error || !data) {
        res.status(409).json({ error: error?.message ?? 'Failed to log periodical issue' });
        return;
      }

      await recordAuditLog({
        actorId: req.boardMember?.id,
        actorName: req.boardMember?.full_name ?? 'Editorial Office',
        action: `Logged ${data.category} "${data.title}" (${data.volume_issue}).`,
        actionType: 'School Paper',
      });

      const [hydrated] = await hydrateCoverSignedUrls([data]);
      res.status(201).json({ schoolPaper: hydrated });
    } catch (err) {
      next(err);
    }
  }
);

schoolPapersRouter.patch(
  '/:id',
  validateUuidParams('id'),
  requirePermission('can_publish_editions'),
  async (req: AuthenticatedRequest, res: Response, next) => {
    try {
      const parsed = updateSchoolPaperSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid update payload' });
        return;
      }

      const payload = {
        ...parsed.data,
        release_date: parsed.data.release_date === '' ? null : parsed.data.release_date,
      };

      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase
        .from('school_papers')
        .update(payload)
        .eq('id', req.params.id)
        .select(SCHOOL_PAPER_COLUMNS)
        .single();

      if (error || !data) {
        res.status(404).json({ error: error?.message ?? 'School paper issue not found' });
        return;
      }

      await recordAuditLog({
        actorId: req.boardMember?.id,
        actorName: req.boardMember?.full_name ?? 'Editorial Office',
        action: `Updated periodical "${data.title}" (${data.status}).`,
        actionType: 'School Paper',
      });

      const [hydrated] = await hydrateCoverSignedUrls([data]);
      res.json({ schoolPaper: hydrated });
    } catch (err) {
      next(err);
    }
  }
);

schoolPapersRouter.post(
  '/:id/cover',
  validateUuidParams('id'),
  requirePermission('can_publish_editions'),
  coverUploadMiddleware.single('cover'),
  async (req: AuthenticatedRequest, res: Response, next) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'A cover image file (.jpg, .png, or .webp) is required.' });
        return;
      }
      if (!hasValidImageMagicBytes(req.file.buffer)) {
        res.status(415).json({ error: 'Invalid image file signature.' });
        return;
      }

      const paperId = String(req.params.id);
      const supabase = getSupabaseAdmin();
      const { data: existing, error: fetchErr } = await supabase
        .from('school_papers')
        .select('id, title, volume_issue')
        .eq('id', paperId)
        .maybeSingle();

      if (fetchErr || !existing) {
        res.status(404).json({ error: 'School paper issue not found.' });
        return;
      }

      const uploaded = await compressAndStoreCoverPhoto(req.file.buffer, 'school-papers', paperId);
      const { error: updateErr } = await supabase
        .from('school_papers')
        .update({ cover_photo_url: uploaded.storagePath })
        .eq('id', paperId);

      if (updateErr) throw new Error(updateErr.message);

      await recordAuditLog({
        actorId: req.boardMember?.id,
        actorName: req.boardMember?.full_name ?? 'Editorial Office',
        action: `Uploaded cover photo for "${existing.title}" (${existing.volume_issue}, ${uploaded.compressedKb} KB).`,
        actionType: 'School Paper',
      });

      res.json({
        cover_photo_url: uploaded.signedUrl ?? uploaded.storagePath,
        storage_path: uploaded.storagePath,
        compressed_kb: uploaded.compressedKb,
      });
    } catch (err) {
      next(err);
    }
  }
);
