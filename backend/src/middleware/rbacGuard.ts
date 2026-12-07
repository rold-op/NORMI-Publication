import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from './authMiddleware';

export type BoardPermission =
  | 'can_import_csv'
  | 'can_upload_photos'
  | 'can_publish_editions'
  | 'is_admin';

export function requirePermission(permission: BoardPermission) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const member = req.boardMember;
    if (!member) {
      res.status(401).json({ error: 'Editorial Board authentication required.' });
      return;
    }

    if (member.status !== 'Active') {
      res.status(403).json({ error: 'Account is suspended.' });
      return;
    }

    if (member.is_admin || member[permission]) {
      next();
      return;
    }

    res.status(403).json({
      error: `Insufficient Editorial Board permission (${permission} required).`,
    });
  };
}
