import { Router, type Response } from 'express';
import { z } from 'zod';
import { getSupabaseAdmin } from '../config/supabaseAdmin';
import { authMiddleware, type AuthenticatedRequest } from '../middleware/authMiddleware';
import { recordAuditLog } from '../services/auditLog.service';

export const claimingRouter = Router();

claimingRouter.use(authMiddleware);

const createClaimSchema = z.object({
  student_id: z.string().uuid(),
  record_id: z.string().uuid().optional().nullable(),
  institutional_student_id: z.string().trim().min(1).max(50),
  student_full_name: z.string().trim().min(1).max(255),
  department: z.string().trim().min(1).max(60),
  course_or_strand: z.string().trim().max(180).optional().nullable(),
  school_year: z.string().trim().max(30).optional().nullable(),
  item_type: z.enum(['yearbook', 'school_papers', 'both']),
  verification_method: z.enum(['rfid_tap', 'manual_search']),
  approved_by_staff_id: z.string().uuid().optional().nullable(),
  approved_by_name: z.string().trim().min(1).max(150),
  remarks: z.string().trim().max(500).optional().nullable(),
});

const bindRfidSchema = z.object({
  rfid_uid: z.string().trim().min(3, 'RFID UID must be at least 3 characters').max(64),
});

claimingRouter.get('/', async (_req: AuthenticatedRequest, res: Response, next) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('claiming_logs')
      .select('*')
      .order('claimed_at', { ascending: false })
      .limit(1000);

    if (error) throw new Error(error.message);
    res.json({ logs: data ?? [] });
  } catch (err) {
    next(err);
  }
});

claimingRouter.post('/', async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const parsed = createClaimSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid claim payload' });
      return;
    }

    const payload = parsed.data;
    const supabase = getSupabaseAdmin();
    const nowIso = new Date().toISOString();

    const claimsYearbook = payload.item_type === 'yearbook' || payload.item_type === 'both';
    const claimsPapers = payload.item_type === 'school_papers' || payload.item_type === 'both';

    if (payload.record_id) {
      const { data: rec, error: recFetchErr } = await supabase
        .from('student_academic_records')
        .select('id, yearbook_claimed, school_papers_claimed')
        .eq('id', payload.record_id)
        .eq('student_id', payload.student_id)
        .single();

      if (recFetchErr || !rec) {
        res.status(404).json({ error: 'Student academic record not found' });
        return;
      }

      if (claimsYearbook && rec.yearbook_claimed) {
        res.status(409).json({ error: 'Yearbook has already been claimed for this student record.' });
        return;
      }
      if (claimsPapers && rec.school_papers_claimed) {
        res.status(409).json({ error: 'School Papers have already been claimed for this student record.' });
        return;
      }

      const recUpdate: Record<string, unknown> = {};
      if (claimsYearbook) {
        recUpdate.yearbook_claimed = true;
        recUpdate.yearbook_claimed_at = nowIso;
      }
      if (claimsPapers) {
        recUpdate.school_papers_claimed = true;
        recUpdate.school_papers_claimed_at = nowIso;
      }

      const { error: recUpdateErr } = await supabase
        .from('student_academic_records')
        .update(recUpdate)
        .eq('id', payload.record_id)
        .eq('student_id', payload.student_id);

      if (recUpdateErr) {
        res.status(400).json({ error: recUpdateErr.message });
        return;
      }
    }

    const studentUpdate: Record<string, unknown> = {};
    if (claimsYearbook) studentUpdate.yearbook_claimed = true;
    if (claimsPapers) studentUpdate.school_papers_claimed = true;
    if (Object.keys(studentUpdate).length > 0) {
      await supabase.from('students').update(studentUpdate).eq('id', payload.student_id);
    }

    const { data: claimLog, error: logErr } = await supabase
      .from('claiming_logs')
      .insert({
        student_id: payload.student_id,
        record_id: payload.record_id ?? null,
        institutional_student_id: payload.institutional_student_id,
        student_full_name: payload.student_full_name,
        department: payload.department,
        course_or_strand: payload.course_or_strand ?? null,
        school_year: payload.school_year ?? null,
        item_type: payload.item_type,
        verification_method: payload.verification_method,
        approved_by_staff_id: payload.approved_by_staff_id ?? req.boardMember?.id ?? null,
        approved_by_name: payload.approved_by_name,
        remarks: payload.remarks || null,
        claimed_at: nowIso,
      })
      .select('*')
      .single();

    if (logErr || !claimLog) {
      res.status(400).json({ error: logErr?.message ?? 'Unable to record claim log' });
      return;
    }

    const itemLabel =
      payload.item_type === 'both'
        ? 'Yearbook & School Papers'
        : payload.item_type === 'yearbook'
          ? 'Yearbook'
          : 'School Papers';

    await recordAuditLog({
      actorId: req.boardMember?.id,
      actorName: payload.approved_by_name,
      action: `Released ${itemLabel} to ${payload.student_full_name} (${payload.institutional_student_id}) via ${
        payload.verification_method === 'rfid_tap' ? 'RFID Tap' : 'Manual Search'
      }.`,
      actionType: payload.item_type === 'school_papers' ? 'School Paper' : 'Yearbook',
    });

    res.status(201).json({ claimLog });
  } catch (err) {
    next(err);
  }
});

claimingRouter.patch('/rfid/:studentId', async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const parsed = bindRfidSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid RFID UID' });
      return;
    }

    const studentId = String(req.params.studentId);
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('students')
      .update({ rfid_uid: parsed.data.rfid_uid })
      .eq('id', studentId)
      .select('id, rfid_uid')
      .single();

    if (error || !data) {
      res.status(400).json({ error: error?.message ?? 'Failed to bind RFID card' });
      return;
    }

    res.json({ student: data });
  } catch (err) {
    next(err);
  }
});
