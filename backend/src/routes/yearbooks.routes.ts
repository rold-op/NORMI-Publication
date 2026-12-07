import { Router, type Response } from 'express';
import { createYearbookSchema, updateYearbookSchema } from '../../../api/validators/zodSchemas';
import { getSupabaseAdmin } from '../config/supabaseAdmin';
import { authMiddleware, type AuthenticatedRequest } from '../middleware/authMiddleware';
import { requirePermission } from '../middleware/rbacGuard';
import { recordAuditLog } from '../services/auditLog.service';

export const yearbooksRouter = Router();

yearbooksRouter.use(authMiddleware);

yearbooksRouter.get('/', async (_req: AuthenticatedRequest, res: Response, next) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('yearbooks')
      .select('*')
      .order('school_year', { ascending: false });

    if (error) throw new Error(error.message);
    res.json({ yearbooks: data ?? [] });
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
        .select('*')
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

      res.status(201).json({ yearbook: data });
    } catch (err) {
      next(err);
    }
  }
);

yearbooksRouter.patch(
  '/:id',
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
        .select('*')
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

      res.json({ yearbook: data });
    } catch (err) {
      next(err);
    }
  }
);
