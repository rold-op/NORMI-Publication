import { Router, type Response } from 'express';
import {
  createBoardMemberSchema,
  updateBoardMemberSchema,
} from '../../../api/validators/zodSchemas';
import { getSupabaseAdmin } from '../config/supabaseAdmin';
import { authMiddleware, type AuthenticatedRequest } from '../middleware/authMiddleware';
import { requirePermission } from '../middleware/rbacGuard';
import { recordAuditLog } from '../services/auditLog.service';

export const editorialBoardRouter = Router();

editorialBoardRouter.use(authMiddleware);

editorialBoardRouter.get('/', async (_req: AuthenticatedRequest, res: Response, next) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('editorial_board')
      .select('*')
      .order('is_admin', { ascending: false })
      .order('full_name', { ascending: true });

    if (error) throw new Error(error.message);
    res.json({ boardMembers: data ?? [] });
  } catch (err) {
    next(err);
  }
});

editorialBoardRouter.get('/audit-logs', async (_req: AuthenticatedRequest, res: Response, next) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('editorial_audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) throw new Error(error.message);
    res.json({ logs: data ?? [] });
  } catch (err) {
    next(err);
  }
});

editorialBoardRouter.post(
  '/',
  requirePermission('is_admin'),
  async (req: AuthenticatedRequest, res: Response, next) => {
    try {
      const parsed = createBoardMemberSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid board member payload' });
        return;
      }

      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase
        .from('editorial_board')
        .insert(parsed.data)
        .select('*')
        .single();

      if (error || !data) {
        res.status(409).json({ error: error?.message ?? 'Failed to assign board member' });
        return;
      }

      await recordAuditLog({
        actorId: req.boardMember?.id,
        actorName: req.boardMember?.full_name ?? 'Publication Adviser',
        action: `Assigned ${data.full_name} as ${data.role} (${data.division}).`,
        actionType: 'RBAC',
      });

      res.status(201).json({ boardMember: data });
    } catch (err) {
      next(err);
    }
  }
);

editorialBoardRouter.patch(
  '/:id',
  requirePermission('is_admin'),
  async (req: AuthenticatedRequest, res: Response, next) => {
    try {
      const parsed = updateBoardMemberSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid board update' });
        return;
      }

      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase
        .from('editorial_board')
        .update(parsed.data)
        .eq('id', req.params.id)
        .select('*')
        .single();

      if (error || !data) {
        res.status(404).json({ error: error?.message ?? 'Board member not found' });
        return;
      }

      await recordAuditLog({
        actorId: req.boardMember?.id,
        actorName: req.boardMember?.full_name ?? 'Publication Adviser',
        action: `Updated RBAC permissions for ${data.full_name} (${data.role}).`,
        actionType: 'RBAC',
      });

      res.json({ boardMember: data });
    } catch (err) {
      next(err);
    }
  }
);

editorialBoardRouter.patch(
  '/:id/status',
  requirePermission('is_admin'),
  async (req: AuthenticatedRequest, res: Response, next) => {
    try {
      const status = req.body?.status;
      if (status !== 'Active' && status !== 'Suspended') {
        res.status(400).json({ error: 'Status must be Active or Suspended.' });
        return;
      }

      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase
        .from('editorial_board')
        .update({ status })
        .eq('id', req.params.id)
        .select('*')
        .single();

      if (error || !data) {
        res.status(404).json({ error: error?.message ?? 'Board member not found' });
        return;
      }

      await recordAuditLog({
        actorId: req.boardMember?.id,
        actorName: req.boardMember?.full_name ?? 'Publication Adviser',
        action: `Changed account status for ${data.full_name} to ${data.status}.`,
        actionType: 'RBAC',
      });

      res.json({ boardMember: data });
    } catch (err) {
      next(err);
    }
  }
);
