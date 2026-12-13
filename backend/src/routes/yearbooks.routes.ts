import { Router, type Response } from 'express';
import { createYearbookSchema, updateYearbookSchema } from '../../../api/validators/zodSchemas';
import { YEARBOOK_COLUMNS } from '../config/dbColumns';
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

export const yearbooksRouter = Router();

yearbooksRouter.use(authMiddleware);

yearbooksRouter.get('/', async (_req: AuthenticatedRequest, res: Response, next) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('yearbooks')
      .select(YEARBOOK_COLUMNS)
      .order('school_year', { ascending: false });

    if (error) throw new Error(error.message);
    const hydrated = await hydrateCoverSignedUrls(data ?? []);
    res.json({ yearbooks: hydrated });
  } catch (err) {
    next(err);
  }
});

yearbooksRouter.post(
  '/',
  requirePermission('can_publish_editions'),
  async (req: AuthenticatedRequest, res: Response, next) => {
    try {
      const parsed = createYearbookSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid yearbook payload' });
        return;
      }

      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase
        .from('yearbooks')
        .insert(parsed.data)
        .select(YEARBOOK_COLUMNS)
        .single();

      if (error || !data) {
        res.status(400).json({ error: error?.message ?? 'Failed to create yearbook' });
        return;
      }

      await recordAuditLog({
        actorId: req.boardMember?.id,
        actorName: req.boardMember?.full_name ?? 'Editorial Office',
        action: `Created Yearbook edition "${data.title}" (SY ${data.school_year}).`,
        actionType: 'Yearbook',
      });

      const [hydrated] = await hydrateCoverSignedUrls([data]);
      res.status(201).json({ yearbook: hydrated });
    } catch (err) {
      next(err);
    }
  }
);

yearbooksRouter.patch(
  '/:id',
  validateUuidParams('id'),
  requirePermission('can_publish_editions'),
  async (req: AuthenticatedRequest, res: Response, next) => {
    try {
      const parsed = updateYearbookSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid yearbook update' });
        return;
      }

      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase
        .from('yearbooks')
        .update(parsed.data)
        .eq('id', req.params.id)
        .select(YEARBOOK_COLUMNS)
        .single();

      if (error || !data) {
        res.status(404).json({ error: error?.message ?? 'Yearbook not found' });
        return;
      }

      await recordAuditLog({
        actorId: req.boardMember?.id,
        actorName: req.boardMember?.full_name ?? 'Editorial Office',
        action: `Updated Yearbook "${data.title}" (${data.status}).`,
        actionType: 'Yearbook',
      });

      const [hydrated] = await hydrateCoverSignedUrls([data]);
      res.json({ yearbook: hydrated });
    } catch (err) {
      next(err);
    }
  }
);

yearbooksRouter.post(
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

      const yearbookId = String(req.params.id);
      const supabase = getSupabaseAdmin();
      const { data: existing, error: fetchErr } = await supabase
        .from('yearbooks')
        .select('id, title, school_year')
        .eq('id', yearbookId)
        .maybeSingle();

      if (fetchErr || !existing) {
        res.status(404).json({ error: 'Yearbook edition not found.' });
        return;
      }

      const uploaded = await compressAndStoreCoverPhoto(req.file.buffer, 'yearbooks', yearbookId);
      const { error: updateErr } = await supabase
        .from('yearbooks')
        .update({ cover_photo_url: uploaded.storagePath })
        .eq('id', yearbookId);

      if (updateErr) throw new Error(updateErr.message);

      await recordAuditLog({
        actorId: req.boardMember?.id,
        actorName: req.boardMember?.full_name ?? 'Editorial Office',
        action: `Uploaded cover photo for Yearbook "${existing.title}" (${uploaded.compressedKb} KB).`,
        actionType: 'Yearbook',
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
