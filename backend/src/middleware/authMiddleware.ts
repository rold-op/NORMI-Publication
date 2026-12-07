import type { NextFunction, Request, Response } from 'express';
import type { EditorialBoardDTO } from '../../../api/contracts/editorialBoard.contract';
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

    const { data: boardMember, error: boardError } = await supabase
      .from('editorial_board')
      .select('*')
      .eq('auth_user_id', userData.user.id)
      .maybeSingle();

    if (boardError) {
      res.status(500).json({ error: 'Failed to resolve Editorial Board RBAC profile.' });
      return;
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
