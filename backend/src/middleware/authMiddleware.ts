import type { NextFunction, Request, Response } from 'express';
import type { EditorialBoardDTO } from '../../../api/contracts/editorialBoard.contract';
import { EDITORIAL_BOARD_COLUMNS } from '../config/dbColumns';
import { getSupabaseAdmin } from '../config/supabaseAdmin';
import { isSupabaseConfigured } from '../config/env';

export interface AuthenticatedRequest extends Request {
  boardMember?: EditorialBoardDTO;
}

export async function authMiddleware(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!isSupabaseConfigured) {
    res.status(503).json({
      error: 'Supabase environment variables are not configured on this backend instance.',
    });
    return;
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing or invalid Bearer authorization token.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Empty authorization token.' });
    return;
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data: userData, error: userError } = await supabase.auth.getUser(token);

    if (userError || !userData.user) {
      res.status(401).json({ error: 'Invalid or expired Supabase session token.' });
      return;
    }

    let { data: boardMember, error: boardError } = await supabase
      .from('editorial_board')
      .select(EDITORIAL_BOARD_COLUMNS)
      .eq('auth_user_id', userData.user.id)
      .maybeSingle();

    if (boardError) {
      res.status(500).json({ error: 'Failed to resolve Editorial Board RBAC profile.' });
      return;
    }

    // Auto-link by email or auto-provision if authenticated user is not yet linked
    if (!boardMember && userData.user.email) {
      const { data: linked } = await supabase
        .from('editorial_board')
        .update({ auth_user_id: userData.user.id, status: 'Active' })
        .ilike('email', userData.user.email)
        .select(EDITORIAL_BOARD_COLUMNS)
        .maybeSingle();

      if (linked) {
        boardMember = linked;
      } else {
        const fullName =
          (userData.user.user_metadata?.full_name as string | undefined) ||
          (userData.user.user_metadata?.name as string | undefined) ||
          userData.user.email.split('@')[0];
        const staffId = `NP-STAFF-${userData.user.id.replace(/-/g, '').slice(0, 6).toUpperCase()}`;
        const { data: created } = await supabase
          .from('editorial_board')
          .insert({
            auth_user_id: userData.user.id,
            full_name: fullName,
            staff_id: staffId,
            email: userData.user.email,
            role: 'Editorial Staff',
            division: 'Executive Board',
            term_sy: '2025-2026',
            status: 'Active',
            can_import_csv: true,
            can_upload_photos: true,
            can_publish_editions: true,
            is_admin: false,
            has_completed_onboarding: false,
          })
          .select(EDITORIAL_BOARD_COLUMNS)
          .single();
        boardMember = created ?? null;
      }
    }

    if (!boardMember) {
      res.status(403).json({ error: 'Authenticated user is not registered on the Editorial Board.' });
      return;
    }

    if (boardMember.status !== 'Active') {
      res.status(403).json({
        error: 'Editorial Board account is Suspended. Contact the Publication Adviser.',
      });
      return;
    }

    req.boardMember = boardMember as EditorialBoardDTO;
    next();
  } catch (err) {
    next(err);
  }
}
