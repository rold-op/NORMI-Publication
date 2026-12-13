import { Router, type Response } from 'express';
import { z } from 'zod';
import {
  createBoardMemberSchema,
  updateBoardMemberSchema,
} from '../../../api/validators/zodSchemas';
import {
  AUDIT_LOG_COLUMNS,
  EDITORIAL_BOARD_COLUMNS,
  PUBLICATION_ROLE_COLUMNS,
} from '../config/dbColumns';
import { getSupabaseAdmin } from '../config/supabaseAdmin';
import { authMiddleware, type AuthenticatedRequest } from '../middleware/authMiddleware';
import { requirePermission } from '../middleware/rbacGuard';
import { validateUuidParams } from '../middleware/securityMiddleware';
import { recordAuditLog } from '../services/auditLog.service';

export const editorialBoardRouter = Router();

editorialBoardRouter.use(authMiddleware);

editorialBoardRouter.get('/', async (_req: AuthenticatedRequest, res: Response, next) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('editorial_board')
      .select(EDITORIAL_BOARD_COLUMNS)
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
      .select(AUDIT_LOG_COLUMNS)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) throw new Error(error.message);
    res.json({ logs: data ?? [] });
  } catch (err) {
    next(err);
  }
});

/** List unclaimed official NORMI publication positions (WHERE assigned_user_id IS NULL ORDER BY display_order ASC) */
editorialBoardRouter.get(
  '/publication-roles',
  async (req: AuthenticatedRequest, res: Response, next) => {
    try {
      const includeTaken = req.query.include_taken === 'true';
      const supabase = getSupabaseAdmin();
      let query = supabase
        .from('publication_roles')
        .select(PUBLICATION_ROLE_COLUMNS)
        .order('display_order', { ascending: true });

      if (!includeTaken) {
        query = query.is('assigned_user_id', null);
      }

      const { data, error } = await query;

      if (error) throw new Error(error.message);
      res.json({ roles: data ?? [] });
    } catch (err) {
      next(err);
    }
  }
);

const claimRoleSchema = z.object({
  role_id: z.string().uuid('Please select a valid publication role.'),
  avatar_url: z.string().trim().url('Invalid avatar URL.').max(2048).optional().nullable(),
});

/**
 * Atomic 1:1 exclusive role assignment for post-signup onboarding.
 * Uses conditional UPDATE WHERE assigned_user_id IS NULL to prevent race conditions.
 */
editorialBoardRouter.post(
  '/onboarding/claim-role',
  async (req: AuthenticatedRequest, res: Response, next) => {
    try {
      const parsed = claimRoleSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid role selection.' });
        return;
      }

      const authUserId = req.boardMember?.auth_user_id;
      if (!authUserId) {
        res.status(401).json({ error: 'Authenticated user profile is not linked.' });
        return;
      }

      const supabase = getSupabaseAdmin();

      // Check if user already holds a claimed role
      const { data: existingRole } = await supabase
        .from('publication_roles')
        .select(PUBLICATION_ROLE_COLUMNS)
        .eq('assigned_user_id', authUserId)
        .maybeSingle();

      if (existingRole) {
        res.status(409).json({
          error: `You have already claimed the role "${existingRole.role_name}".`,
          code: 'USER_ALREADY_ASSIGNED_ROLE',
        });
        return;
      }

      // Atomic conditional update: succeeds ONLY if assigned_user_id IS NULL
      const { data: claimedRole, error: claimErr } = await supabase
        .from('publication_roles')
        .update({
          assigned_user_id: authUserId,
          assigned_at: new Date().toISOString(),
        })
        .eq('id', parsed.data.role_id)
        .is('assigned_user_id', null)
        .select(PUBLICATION_ROLE_COLUMNS)
        .maybeSingle();

      if (claimErr) {
        res.status(409).json({
          error: 'This role was just claimed by another user. Please choose another position.',
          code: 'ROLE_ALREADY_TAKEN',
        });
        return;
      }

      if (!claimedRole) {
        res.status(409).json({
          error: 'This role has already been claimed by another user. Please select an available role.',
          code: 'ROLE_ALREADY_TAKEN',
        });
        return;
      }

      const memberUpdate: Record<string, unknown> = {
        role: claimedRole.role_name,
        publication_role_id: claimedRole.id,
        has_completed_onboarding: true,
      };
      if (parsed.data.avatar_url) {
        memberUpdate.avatar_url = parsed.data.avatar_url;
      }

      const { data: updatedMember, error: memberErr } = await supabase
        .from('editorial_board')
        .update(memberUpdate)
        .eq('auth_user_id', authUserId)
        .select(EDITORIAL_BOARD_COLUMNS)
        .single();

      if (memberErr || !updatedMember) {
        res.status(500).json({ error: memberErr?.message ?? 'Failed to complete onboarding profile.' });
        return;
      }

      await recordAuditLog({
        actorId: updatedMember.id,
        actorName: updatedMember.full_name,
        action: `Claimed exclusive publication role: ${claimedRole.role_name}.`,
        actionType: 'RBAC',
      });

      res.json({
        role: claimedRole,
        boardMember: updatedMember,
      });
    } catch (err) {
      next(err);
    }
  }
);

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
        .select(EDITORIAL_BOARD_COLUMNS)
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
  validateUuidParams('id'),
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
        .select(EDITORIAL_BOARD_COLUMNS)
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
  validateUuidParams('id'),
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
        .select(EDITORIAL_BOARD_COLUMNS)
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

editorialBoardRouter.delete(
  '/:id',
  validateUuidParams('id'),
  requirePermission('is_admin'),
  async (req: AuthenticatedRequest, res: Response, next) => {
    try {
      const targetId = String(req.params.id);
      if (req.boardMember?.id === targetId) {
        res.status(400).json({ error: 'You cannot delete your own active administrator account.' });
        return;
      }

      const supabase = getSupabaseAdmin();
      const { data: existing, error: fetchErr } = await supabase
        .from('editorial_board')
        .select('id, full_name, role')
        .eq('id', targetId)
        .maybeSingle();

      if (fetchErr || !existing) {
        res.status(404).json({ error: 'Board member not found' });
        return;
      }

      const { error: deleteErr } = await supabase
        .from('editorial_board')
        .delete()
        .eq('id', targetId);

      if (deleteErr) {
        res.status(400).json({ error: deleteErr.message });
        return;
      }

      await recordAuditLog({
        actorId: req.boardMember?.id,
        actorName: req.boardMember?.full_name ?? 'Publication Adviser',
        action: `Removed ${existing.full_name} (${existing.role}) from Editorial Board.`,
        actionType: 'RBAC',
      });

      res.json({ deletedId: targetId });
    } catch (err) {
      next(err);
    }
  }
);
