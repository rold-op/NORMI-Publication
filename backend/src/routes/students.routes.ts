import { Router, type Response } from 'express';
import {
  buildExportCsvFilename,
  filterRecordsForCsvExport,
  isGraduatingTier,
  type StudentWithRecordsDTO,
} from '../../../api/contracts/students.contract';
import {
  addAcademicLevelSchema,
  createStudentSchema,
  csvExportQuerySchema,
  csvImportCommitSchema,
  updateStudentSchema,
} from '../../../api/validators/zodSchemas';
import { env } from '../config/env';
import { getSupabaseAdmin } from '../config/supabaseAdmin';
import { authMiddleware, type AuthenticatedRequest } from '../middleware/authMiddleware';
import { requirePermission } from '../middleware/rbacGuard';
import { recordAuditLog } from '../services/auditLog.service';
import {
  commitCsvRows,
  parseCsvBufferToRows,
  previewCsvRows,
} from '../services/csvIngestion.service';

export const studentsRouter = Router();

studentsRouter.use(authMiddleware);

async function hydratePortraitSignedUrls(
  students: StudentWithRecordsDTO[]
): Promise<StudentWithRecordsDTO[]> {
  const storagePaths: string[] = [];
  for (const st of students) {
    for (const rec of st.records ?? []) {
      if (
        rec.photo_url &&
        !rec.photo_url.startsWith('http://') &&
        !rec.photo_url.startsWith('https://') &&
        !rec.photo_url.startsWith('data:')
      ) {
        storagePaths.push(rec.photo_url);
      }
    }
  }

  if (storagePaths.length === 0) return students;

  const supabase = getSupabaseAdmin();
  const { data } = await supabase.storage
    .from(env.SUPABASE_STORAGE_BUCKET)
    .createSignedUrls(Array.from(new Set(storagePaths)), 60 * 60 * 24 * 7);

  const signedMap = new Map<string, string>();
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) {
      signedMap.set(item.path, item.signedUrl);
    }
  }

  return students.map((st) => ({
    ...st,
    records: (st.records ?? []).map((rec) => ({
      ...rec,
      photo_url: rec.photo_url ? signedMap.get(rec.photo_url) ?? rec.photo_url : null,
    })),
  }));
}

const SUPABASE_PAGE_SIZE = 1000;

async function fetchAllStudentsFromDb(): Promise<StudentWithRecordsDTO[]> {
  const supabase = getSupabaseAdmin();
  const allStudents: StudentWithRecordsDTO[] = [];
  let offset = 0;

  while (true) {
    const { data, error } = await supabase
      .from('students')
      .select('*, records:student_academic_records(*)')
      .order('last_name', { ascending: true })
      .order('id', { ascending: true })
      .range(offset, offset + SUPABASE_PAGE_SIZE - 1);

    if (error) throw new Error(error.message);
    if (!data || data.length === 0) break;

    allStudents.push(...(data as StudentWithRecordsDTO[]));
    if (data.length < SUPABASE_PAGE_SIZE) break;
    offset += SUPABASE_PAGE_SIZE;
  }

  return allStudents;
}

studentsRouter.get('/', async (_req: AuthenticatedRequest, res: Response, next) => {
  try {
    const allStudents = await fetchAllStudentsFromDb();
    const hydrated = await hydratePortraitSignedUrls(allStudents);
    res.json({ students: hydrated });
  } catch (err) {
    next(err);
  }
});

studentsRouter.get('/alumni-archive', async (_req: AuthenticatedRequest, res: Response, next) => {
  try {
    const allStudents = await fetchAllStudentsFromDb();
    const verifiedOnly = allStudents
      .map((student) => ({
        ...student,
        records: (student.records ?? []).filter(
          (rec) =>
            rec.is_verified === true &&
            Boolean(rec.photo_url && rec.photo_url.trim().length > 0) &&
            ['Elementary', 'Junior High', 'Senior High', 'College'].includes(rec.department)
        ),
      }))
      .filter((student) => student.records.length > 0);
    const hydrated = await hydratePortraitSignedUrls(verifiedOnly);
    res.json({ alumni: hydrated });
  } catch (err) {
    next(err);
  }
});

studentsRouter.patch(
  '/:id/records/:recordId/verify',
  requirePermission('can_import_csv'),
  async (req: AuthenticatedRequest, res: Response, next) => {
    try {
      const studentId = String(req.params.id);
      const recordId = String(req.params.recordId);
      const nextVerified = Boolean(req.body?.is_verified);

      const supabase = getSupabaseAdmin();
      const { data: existing, error: fetchErr } = await supabase
        .from('student_academic_records')
        .select('*')
        .eq('id', recordId)
        .eq('student_id', studentId)
        .single();

      if (fetchErr || !existing) {
        res.status(404).json({ error: 'Academic record not found' });
        return;
      }

      if (nextVerified && (!existing.photo_url || String(existing.photo_url).trim().length === 0)) {
        res.status(400).json({
          error:
            'A graduating portrait photo must be uploaded before verifying a record for the Alumni Archive.',
        });
        return;
      }

      const verifiedAt = nextVerified ? new Date().toISOString() : null;
      const { data: updated, error: updateErr } = await supabase
        .from('student_academic_records')
        .update({
          is_verified: nextVerified,
          verified_at: verifiedAt,
        })
        .eq('id', recordId)
        .eq('student_id', studentId)
        .select('*')
        .single();

      if (updateErr || !updated) {
        res.status(400).json({ error: updateErr?.message ?? 'Failed to update verification status' });
        return;
      }

      await recordAuditLog({
        actorId: req.boardMember?.id,
        actorName: req.boardMember?.full_name ?? 'Editorial Office',
        action: `${nextVerified ? 'Verified' : 'Unverified'} graduate record ${updated.department_student_id} (${updated.department}) for Alumni Archive.`,
        actionType: 'Student Record',
      });

      res.json({ record: updated });
    } catch (err) {
      next(err);
    }
  }
);

studentsRouter.post(
  '/',
  requirePermission('can_import_csv'),
  async (req: AuthenticatedRequest, res: Response, next) => {
    try {
      const parsed = createStudentSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid student payload' });
        return;
      }

      const payload = parsed.data;
      const supabase = getSupabaseAdmin();

      const { data: student, error: studentErr } = await supabase
        .from('students')
        .insert({
          first_name: payload.first_name,
          middle_initial: payload.middle_initial || null,
          last_name: payload.last_name,
          gender: payload.gender || null,
          address: payload.address,
          phone_number: payload.phone_number || null,
        })
        .select('*')
        .single();

      if (studentErr || !student) {
        res.status(400).json({ error: studentErr?.message ?? 'Failed to create student' });
        return;
      }

      const { data: record, error: recErr } = await supabase
        .from('student_academic_records')
        .insert({
          student_id: student.id,
          department: payload.department,
          department_student_id: payload.department_student_id,
          course_or_strand: payload.course_or_strand || null,
          section: payload.section || null,
          year_level: payload.year_level,
          school_year_graduated: payload.school_year_graduated || null,
        })
        .select('*')
        .single();

      if (recErr || !record) {
        await supabase.from('students').delete().eq('id', student.id);
        res.status(409).json({ error: recErr?.message ?? 'Duplicate department student ID' });
        return;
      }

      await recordAuditLog({
        actorId: req.boardMember?.id,
        actorName: req.boardMember?.full_name ?? 'Editorial Office',
        action: `Added student profile ${payload.first_name} ${payload.last_name} (${payload.department_student_id}).`,
        actionType: 'Student Record',
      });

      res.status(201).json({ student: { ...student, records: [record] } });
    } catch (err) {
      next(err);
    }
  }
);

studentsRouter.patch(
  '/:id',
  requirePermission('can_import_csv'),
  async (req: AuthenticatedRequest, res: Response, next) => {
    try {
      const parsed = updateStudentSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid update payload' });
        return;
      }

      const payload = parsed.data;
      const supabase = getSupabaseAdmin();

      const { data: student, error: studentErr } = await supabase
        .from('students')
        .update({
          first_name: payload.first_name,
          middle_initial: payload.middle_initial || null,
          last_name: payload.last_name,
          gender: payload.gender || null,
          address: payload.address,
          phone_number: payload.phone_number || null,
        })
        .eq('id', req.params.id)
        .select('*')
        .single();

      if (studentErr || !student) {
        res.status(404).json({ error: studentErr?.message ?? 'Student not found' });
        return;
      }

      if (payload.record_id && payload.department && payload.department_student_id && payload.year_level) {
        const stillEligible = isGraduatingTier(payload.department, payload.year_level);
        const recUpdate: Record<string, unknown> = {
          department: payload.department,
          department_student_id: payload.department_student_id,
          course_or_strand: payload.course_or_strand || null,
          section: payload.section || null,
          year_level: payload.year_level,
          school_year_graduated: payload.school_year_graduated || null,
        };
        if (!stillEligible) {
          recUpdate.photo_url = null;
          recUpdate.photo_size_kb = null;
        }
        const { error: recErr } = await supabase
          .from('student_academic_records')
          .update(recUpdate)
          .eq('id', payload.record_id)
          .eq('student_id', req.params.id);

        if (recErr) {
          res.status(409).json({ error: recErr.message });
          return;
        }
      }

      const { data: records } = await supabase
        .from('student_academic_records')
        .select('*')
        .eq('student_id', req.params.id);

      await recordAuditLog({
        actorId: req.boardMember?.id,
        actorName: req.boardMember?.full_name ?? 'Editorial Office',
        action: `Updated profile for ${payload.first_name} ${payload.last_name}.`,
        actionType: 'Student Record',
      });

      const [hydratedStudent] = await hydratePortraitSignedUrls([
        { ...(student as StudentWithRecordsDTO), records: (records ?? []) as StudentWithRecordsDTO['records'] },
      ]);
      res.json({ student: hydratedStudent });
    } catch (err) {
      next(err);
    }
  }
);

studentsRouter.post(
  '/:id/levels',
  requirePermission('can_import_csv'),
  async (req: AuthenticatedRequest, res: Response, next) => {
    try {
      const parsed = addAcademicLevelSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid academic level payload' });
        return;
      }

      const payload = parsed.data;
      const supabase = getSupabaseAdmin();

      const { data: record, error } = await supabase
        .from('student_academic_records')
        .insert({
          student_id: req.params.id,
          department: payload.department,
          department_student_id: payload.department_student_id,
          course_or_strand: payload.course_or_strand || null,
          section: payload.section || null,
          year_level: payload.year_level,
          school_year_graduated: payload.school_year_graduated || null,
        })
        .select('*')
        .single();

      if (error || !record) {
        res.status(409).json({ error: error?.message ?? 'Could not attach academic level' });
        return;
      }

      await recordAuditLog({
        actorId: req.boardMember?.id,
        actorName: req.boardMember?.full_name ?? 'Editorial Office',
        action: `Attached ${payload.department} (${payload.year_level}, ${payload.department_student_id}) to alumni profile.`,
        actionType: 'Student Record',
      });

      res.status(201).json({ record });
    } catch (err) {
      next(err);
    }
  }
);

studentsRouter.post(
  '/import/preview',
  requirePermission('can_import_csv'),
  async (req: AuthenticatedRequest, res: Response, next) => {
    try {
      const rows =
        typeof req.body?.csv === 'string'
          ? parseCsvBufferToRows(req.body.csv)
          : Array.isArray(req.body?.rows)
            ? req.body.rows
            : [];

      if (rows.length === 0) {
        res.status(400).json({ error: 'Provide either csv string or non-empty rows array.' });
        return;
      }

      const preview = await previewCsvRows(rows);
      res.json({ rows: preview });
    } catch (err) {
      next(err);
    }
  }
);

studentsRouter.post(
  '/import/commit',
  requirePermission('can_import_csv'),
  async (req: AuthenticatedRequest, res: Response, next) => {
    try {
      const parsed = csvImportCommitSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid CSV commit payload' });
        return;
      }

      const summary = await commitCsvRows(parsed.data.rows);
      const allStudents = await fetchAllStudentsFromDb();

      await recordAuditLog({
        actorId: req.boardMember?.id,
        actorName: req.boardMember?.full_name ?? 'Editorial Office',
        action: `Committed CSV roster import: ${summary.newProfilesCount} new profiles, ${summary.linkedAlumniCount} alumni linked.`,
        actionType: 'CSV Import',
      });

      const hydratedStudents = await hydratePortraitSignedUrls(allStudents);
      res.json({ ...summary, students: hydratedStudents });
    } catch (err) {
      next(err);
    }
  }
);

studentsRouter.get('/export/count', async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const parsed = csvExportQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid export filters' });
      return;
    }

    const allStudents = await fetchAllStudentsFromDb();
    const matched = filterRecordsForCsvExport(allStudents, parsed.data);
    const filename = buildExportCsvFilename(parsed.data);

    res.json({
      count: matched.length,
      filename,
    });
  } catch (err) {
    next(err);
  }
});

studentsRouter.get('/export/csv', async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const parsed = csvExportQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid export filters' });
      return;
    }

    const allStudents = await fetchAllStudentsFromDb();
    const matched = filterRecordsForCsvExport(allStudents, parsed.data);
    const filename = buildExportCsvFilename(parsed.data);

    const header = [
      'First Name',
      'Middle Initial',
      'Last Name',
      'Gender',
      'Address',
      'Phone Number',
      'Department',
      'Course/Strand',
      'Year Level',
      'Section',
      'Department Student ID',
      'School Year Graduated',
      'Portrait Status',
      'Portrait Size KB',
    ].join(',');

    const escapeCsv = (val: string | number | null | undefined): string => {
      const str = String(val ?? '');
      return str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')
        ? `"${str.replace(/"/g, '""')}"`
        : str;
    };

    const lines: string[] = [header];
    for (const { student, record: rec } of matched) {
      const eligible = isGraduatingTier(rec.department, rec.year_level);
      const portraitStatus = !eligible
        ? 'Locked (Non-Graduating)'
        : rec.photo_url
          ? 'JPEG Uploaded'
          : 'Pending Portrait';
      lines.push(
        [
          student.first_name,
          student.middle_initial,
          student.last_name,
          student.gender ?? '',
          student.address,
          student.phone_number,
          rec.department,
          rec.course_or_strand,
          rec.year_level,
          rec.section ?? '',
          rec.department_student_id,
          rec.school_year_graduated ?? 'In Progress',
          portraitStatus,
          rec.photo_size_kb ?? '',
        ]
          .map(escapeCsv)
          .join(',')
      );
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(`\uFEFF${lines.join('\r\n')}`);
  } catch (err) {
    next(err);
  }
});
