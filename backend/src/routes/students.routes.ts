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
import {
  ACADEMIC_RECORD_COLUMNS,
  AUDIT_LOG_COLUMNS,
  CLAIMING_LOG_COLUMNS,
  STUDENT_COLUMNS,
  STUDENT_WITH_RECORDS_SELECT,
} from '../config/dbColumns';
import { env } from '../config/env';
import { getSupabaseAdmin } from '../config/supabaseAdmin';
import { authMiddleware, type AuthenticatedRequest } from '../middleware/authMiddleware';
import { requirePermission } from '../middleware/rbacGuard';
import { sanitizePostgrestSearch, validateUuidParams } from '../middleware/securityMiddleware';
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

  const { count, error: countErr } = await supabase
    .from('students')
    .select('id', { count: 'exact', head: true });

  if (countErr) throw new Error(countErr.message);
  const total = count ?? 0;
  if (total === 0) return [];

  const totalPages = Math.ceil(total / SUPABASE_PAGE_SIZE);
  const pagePromises = Array.from({ length: totalPages }, (_, pageIdx) => {
    const offset = pageIdx * SUPABASE_PAGE_SIZE;
    return supabase
      .from('students')
      .select(STUDENT_WITH_RECORDS_SELECT)
      .order('last_name', { ascending: true })
      .order('id', { ascending: true })
      .range(offset, offset + SUPABASE_PAGE_SIZE - 1);
  });

  const results = await Promise.all(pagePromises);
  const allStudents: StudentWithRecordsDTO[] = [];
  for (const res of results) {
    if (res.error) throw new Error(res.error.message);
    if (res.data) allStudents.push(...(res.data as StudentWithRecordsDTO[]));
  }

  return allStudents;
}

studentsRouter.get('/dashboard-summary', async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const supabase = getSupabaseAdmin();
    const schoolYear = typeof req.query.school_year === 'string' ? req.query.school_year.trim() : '';
    const filterSy = schoolYear && schoolYear !== 'ALL' ? schoolYear : null;

    const buildRecCount = () => {
      let q = supabase
        .from('student_academic_records')
        .select('id', { count: 'exact', head: true });
      if (filterSy) q = q.eq('school_year_graduated', filterSy);
      return q;
    };

    const recentClaimsQuery = supabase
      .from('claiming_logs')
      .select(CLAIMING_LOG_COLUMNS)
      .order('claimed_at', { ascending: false })
      .limit(10);
    if (filterSy) recentClaimsQuery.eq('school_year', filterSy);

    const [
      totalStudentsRes,
      totalRecordsRes,
      verifiedAlumniRes,
      yearbooksClaimedRes,
      papersClaimedRes,
      bothClaimedRes,
      recentClaimsRes,
      recentAuditsRes,
    ] = await Promise.all([
      supabase.from('students').select('id', { count: 'exact', head: true }),
      buildRecCount(),
      buildRecCount().eq('is_verified', true).not('photo_url', 'is', null),
      buildRecCount().eq('yearbook_claimed', true),
      buildRecCount().eq('school_papers_claimed', true),
      buildRecCount().eq('yearbook_claimed', true).eq('school_papers_claimed', true),
      recentClaimsQuery,
      supabase
        .from('editorial_audit_logs')
        .select(AUDIT_LOG_COLUMNS)
        .order('created_at', { ascending: false })
        .limit(15),
    ]);

    res.json({
      summary: {
        totalStudents: totalStudentsRes.count ?? 0,
        totalRecords: totalRecordsRes.count ?? 0,
        verifiedAlumni: verifiedAlumniRes.count ?? 0,
        yearbooksClaimed: yearbooksClaimedRes.count ?? 0,
        schoolPapersClaimed: papersClaimedRes.count ?? 0,
        bothClaimed: bothClaimedRes.count ?? 0,
      },
      recentClaims: recentClaimsRes.data ?? [],
      recentAuditLogs: recentAuditsRes.data ?? [],
    });
  } catch (err) {
    next(err);
  }
});

studentsRouter.get('/', async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const rawPage = req.query.page ? Number(req.query.page) : null;
    const rawLimit = req.query.limit ? Number(req.query.limit) : null;

    if (rawPage !== null || rawLimit !== null) {
      const supabase = getSupabaseAdmin();
      const page = Math.max(1, Number.isFinite(rawPage) && rawPage ? Math.floor(rawPage) : 1);
      const limit = Math.min(
        100,
        Math.max(1, Number.isFinite(rawLimit) && rawLimit ? Math.floor(rawLimit) : 50)
      );
      const from = (page - 1) * limit;
      const to = from + limit - 1;
      const rawSearch = typeof req.query.search === 'string' ? req.query.search : '';
      const search = sanitizePostgrestSearch(rawSearch);

      let query = supabase
        .from('students')
        .select(STUDENT_WITH_RECORDS_SELECT, { count: 'exact' })
        .order('last_name', { ascending: true })
        .order('id', { ascending: true });

      if (search) {
        query = query.or(
          `first_name.ilike.%${search}%,last_name.ilike.%${search}%,rfid_uid.ilike.%${search}%`
        );
      }

      const { data, count, error } = await query.range(from, to);
      if (error) throw new Error(error.message);

      const hydrated = await hydratePortraitSignedUrls((data ?? []) as StudentWithRecordsDTO[]);
      const total = count ?? hydrated.length;
      res.json({
        students: hydrated,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
          hasMore: from + hydrated.length < total,
        },
      });
      return;
    }

    const allStudents = await fetchAllStudentsFromDb();
    const hydrated = await hydratePortraitSignedUrls(allStudents);
    res.json({ students: hydrated });
  } catch (err) {
    next(err);
  }
});

studentsRouter.get('/alumni-archive', async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const supabase = getSupabaseAdmin();
    const rawPage = req.query.page ? Number(req.query.page) : null;
    const rawLimit = req.query.limit ? Number(req.query.limit) : null;
    const department = typeof req.query.department === 'string' ? req.query.department.trim() : '';
    const schoolYear = typeof req.query.school_year === 'string' ? req.query.school_year.trim() : '';

    // Single relational query directly on verified records with portraits (eliminates 5,000-row scan)
    let query = supabase
      .from('student_academic_records')
      .select(`${ACADEMIC_RECORD_COLUMNS}, student:students(${STUDENT_COLUMNS})`, { count: 'exact' })
      .eq('is_verified', true)
      .not('photo_url', 'is', null)
      .neq('photo_url', '')
      .in('department', ['Elementary', 'Junior High', 'Senior High', 'College'])
      .order('verified_at', { ascending: false });

    if (department && department !== 'ALL') query = query.eq('department', department);
    if (schoolYear && schoolYear !== 'ALL') query = query.eq('school_year_graduated', schoolYear);

    const page = rawPage !== null ? Math.max(1, Math.floor(rawPage)) : 1;
    const limit =
      rawLimit !== null ? Math.min(100, Math.max(1, Math.floor(rawLimit))) : 50;

    if (rawPage !== null || rawLimit !== null) {
      const from = (page - 1) * limit;
      query = query.range(from, from + limit - 1);
    }

    const { data, count, error } = await query;
    if (error) throw new Error(error.message);

    // Group joined records back into StudentWithRecordsDTO shape
    const studentMap = new Map<string, StudentWithRecordsDTO>();
    for (const row of (data ?? []) as Array<Record<string, unknown>>) {
      const st = row.student as StudentWithRecordsDTO | null;
      if (!st || !st.id) continue;
      const { student: _ignored, ...recFields } = row;
      const existing = studentMap.get(st.id);
      if (existing) {
        existing.records.push(recFields as unknown as StudentWithRecordsDTO['records'][number]);
      } else {
        studentMap.set(st.id, {
          ...st,
          records: [recFields as unknown as StudentWithRecordsDTO['records'][number]],
        });
      }
    }

    const hydrated = await hydratePortraitSignedUrls(Array.from(studentMap.values()));
    const total = count ?? hydrated.length;
    res.json({
      alumni: hydrated,
      ...(rawPage !== null || rawLimit !== null
        ? {
            pagination: {
              page,
              limit,
              total,
              totalPages: Math.max(1, Math.ceil(total / limit)),
              hasMore: (page - 1) * limit + (data?.length ?? 0) < total,
            },
          }
        : {}),
    });
  } catch (err) {
    next(err);
  }
});

studentsRouter.patch(
  '/:id/records/:recordId/verify',
  validateUuidParams('id', 'recordId'),
  requirePermission('can_import_csv'),
  async (req: AuthenticatedRequest, res: Response, next) => {
    try {
      const studentId = String(req.params.id);
      const recordId = String(req.params.recordId);
      const nextVerified = Boolean(req.body?.is_verified);

      const supabase = getSupabaseAdmin();
      const { data: existing, error: fetchErr } = await supabase
        .from('student_academic_records')
        .select('id, student_id, photo_url, department, department_student_id')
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
        .select(ACADEMIC_RECORD_COLUMNS)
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
        .select(STUDENT_COLUMNS)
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
        .select(ACADEMIC_RECORD_COLUMNS)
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
  validateUuidParams('id'),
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
        .select(STUDENT_COLUMNS)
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
        .select(ACADEMIC_RECORD_COLUMNS)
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
  validateUuidParams('id'),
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
        .select(ACADEMIC_RECORD_COLUMNS)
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
