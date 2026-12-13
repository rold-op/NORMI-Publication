import { Router, type Response } from 'express';
import { isGraduatingTier, type Department } from '../../../api/contracts/students.contract';
import { getSupabaseAdmin } from '../config/supabaseAdmin';
import { authMiddleware, type AuthenticatedRequest } from '../middleware/authMiddleware';
import { requirePermission } from '../middleware/rbacGuard';
import { hasValidJpegMagicBytes, validateUuidParams } from '../middleware/securityMiddleware';
import { portraitUploadMiddleware } from '../middleware/uploadMiddleware';
import { recordAuditLog } from '../services/auditLog.service';
import { compressAndStorePortrait } from '../services/imageCompression.service';

export const portraitsRouter = Router();

portraitsRouter.use(authMiddleware);

portraitsRouter.post(
  '/:recordId',
  validateUuidParams('recordId'),
  requirePermission('can_upload_photos'),
  portraitUploadMiddleware.single('portrait'),
  async (req: AuthenticatedRequest, res: Response, next) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'A .jpg or .jpeg portrait file is required.' });
        return;
      }

      if (!hasValidJpegMagicBytes(req.file.buffer)) {
        res.status(415).json({
          error: 'Invalid JPEG file signature. Only authentic .jpg or .jpeg images are accepted.',
        });
        return;
      }

      const supabase = getSupabaseAdmin();
      const { data: record, error: recErr } = await supabase
        .from('student_academic_records')
        .select('id, student_id, department, year_level, department_student_id')
        .eq('id', req.params.recordId)
        .maybeSingle();

      if (recErr) throw new Error(recErr.message);
      if (!record) {
        res.status(404).json({ error: 'Academic record not found.' });
        return;
      }

      if (!isGraduatingTier(record.department as Department, record.year_level)) {
        res.status(403).json({
          error: `Portrait uploads are locked for non-graduating tier (${record.department} — ${record.year_level}).`,
        });
        return;
      }

      const compressed = await compressAndStorePortrait(
        req.file.buffer,
        record.student_id,
        record.id
      );

      const { error: updateErr } = await supabase
        .from('student_academic_records')
        .update({
          photo_url: compressed.storagePath,
          photo_size_kb: compressed.compressedKb,
        })
        .eq('id', record.id);

      if (updateErr) throw new Error(updateErr.message);

      await recordAuditLog({
        actorId: req.boardMember?.id,
        actorName: req.boardMember?.full_name ?? 'Editorial Office',
        action: `Uploaded graduating JPEG portrait for ${record.department_student_id} (${compressed.originalKb} KB -> ${compressed.compressedKb} KB).`,
        actionType: 'Portrait',
      });

      res.json({
        record_id: record.id,
        student_id: record.student_id,
        department: record.department,
        year_level: record.year_level,
        photo_url: compressed.signedUrl ?? compressed.storagePath,
        photo_size_kb: compressed.compressedKb,
        original_size_kb: compressed.originalKb,
        dimensions: {
          width: compressed.width,
          height: compressed.height,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);
