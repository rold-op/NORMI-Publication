import { Router, type Response } from 'express';
import {
  createSchoolPaperSchema,
  updateSchoolPaperSchema,
} from '../../../api/validators/zodSchemas';
import { getSupabaseAdmin } from '../config/supabaseAdmin';
import { authMiddleware, type AuthenticatedRequest } from '../middleware/authMiddleware';
import { requirePermission } from '../middleware/rbacGuard';
import { recordAuditLog } from '../services/auditLog.service';

export const schoolPapersRouter = Router();

schoolPapersRouter.use(authMiddleware);

schoolPapersRouter.get('/', async (_req: AuthenticatedRequest, res: Response, next) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('school_papers')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw new Error(error.message);
    res.json({ schoolPapers: data ?? [] });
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
        .select('*')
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

      res.status(201).json({ schoolPaper: data });
    } catch (err) {
      next(err);
    }
  }
);

schoolPapersRouter.patch(
  '/:id',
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
        .select('*')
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

      res.json({ schoolPaper: data });
    } catch (err) {
      next(err);
    }
  }
);
