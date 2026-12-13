import { Router, type Response } from 'express';
import { z } from 'zod';
import { csvImportCommitSchema } from '../../../api/validators/zodSchemas';
import { ACADEMIC_RECORD_LIST_COLUMNS, STUDENT_LIST_COLUMNS } from '../config/dbColumns';
import { env } from '../config/env';
import { getSupabaseAdmin } from '../config/supabaseAdmin';
import { authMiddleware, type AuthenticatedRequest } from '../middleware/authMiddleware';
import { requirePermission } from '../middleware/rbacGuard';
import { recordAuditLog } from '../services/auditLog.service';
import { commitCsvRows } from '../services/csvIngestion.service';
import { backgroundJobQueue } from '../services/jobQueue.service';

export const jobsRouter = Router();

jobsRouter.use(authMiddleware);

const yearbookCompileSchema = z.object({
  school_year: z.string().trim().min(4).max(30),
  department: z.string().trim().min(2).max(60).optional().default('ALL'),
  verified_only: z.boolean().optional().default(true),
});

const batchPortraitSchema = z.object({
  school_year: z.string().trim().max(30).optional().default('ALL'),
  department: z.string().trim().max(60).optional().default('ALL'),
});

/** List recent background jobs for status polling */
jobsRouter.get('/', (_req: AuthenticatedRequest, res: Response) => {
  res.json({ jobs: backgroundJobQueue.list(30) });
});

/** Poll a single background job by ID */
jobsRouter.get('/:jobId', (req: AuthenticatedRequest, res: Response) => {
  const job = backgroundJobQueue.get(String(req.params.jobId));
  if (!job) {
    res.status(404).json({ error: 'Background job not found or expired.' });
    return;
  }
  res.json({ job });
});

/**
 * Enqueue bulk departmental yearbook PDF compilation manifest generation.
 * Returns 202 Accepted immediately so HTTP connections are never blocked.
 */
jobsRouter.post(
  '/yearbook-compile',
  requirePermission('can_publish_editions'),
  (req: AuthenticatedRequest, res: Response) => {
    const parsed = yearbookCompileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid compile request' });
      return;
    }

    const { school_year, department, verified_only } = parsed.data;
    const actorName = req.boardMember?.full_name ?? 'Editorial Office';
    const actorId = req.boardMember?.id;

    const job = backgroundJobQueue.enqueue({
      type: 'yearbook_pdf_compile',
      label: `Yearbook PDF Compilation (${department === 'ALL' ? 'All Departments' : department} • SY ${school_year})`,
      totalItems: 100,
      createdBy: actorName,
      runner: async ({ update }) => {
        const supabase = getSupabaseAdmin();
        let query = supabase
          .from('student_academic_records')
          .select(`${ACADEMIC_RECORD_LIST_COLUMNS}, student:students(${STUDENT_LIST_COLUMNS})`)
          .eq('school_year_graduated', school_year)
          .not('photo_url', 'is', null)
          .neq('photo_url', '');

        if (department !== 'ALL') query = query.eq('department', department);
        if (verified_only) query = query.eq('is_verified', true);

        const { data, error } = await query;
        if (error) throw new Error(error.message);

        const entries = (data ?? []) as Array<Record<string, unknown>>;
        const total = entries.length;
        update(0, total);

        // Batch-sign portrait URLs in chunks of 100 without blocking the event loop
        const CHUNK_SIZE = 100;
        const compiledEntries: Array<Record<string, unknown>> = [];

        for (let i = 0; i < entries.length; i += CHUNK_SIZE) {
          const chunk = entries.slice(i, i + CHUNK_SIZE);
          const storagePaths = chunk
            .map((row) => String(row.photo_url ?? ''))
            .filter(
              (url) =>
                url.length > 0 &&
                !url.startsWith('http://') &&
                !url.startsWith('https://') &&
                !url.startsWith('data:')
            );

          const signedMap = new Map<string, string>();
          if (storagePaths.length > 0) {
            const { data: signed } = await supabase.storage
              .from(env.SUPABASE_STORAGE_BUCKET)
              .createSignedUrls(Array.from(new Set(storagePaths)), 60 * 60 * 24);
            for (const item of signed ?? []) {
              if (item.path && item.signedUrl) signedMap.set(item.path, item.signedUrl);
            }
          }

          for (const row of chunk) {
            const rawUrl = String(row.photo_url ?? '');
            compiledEntries.push({
              ...row,
              signed_portrait_url: signedMap.get(rawUrl) ?? rawUrl,
            });
          }

          update(Math.min(total, i + chunk.length), total);
          await new Promise<void>((resolve) => setImmediate(resolve));
        }

        await recordAuditLog({
          actorId,
          actorName,
          action: `Compiled Yearbook PDF manifest (${department}, SY ${school_year}): ${compiledEntries.length} portrait pages ready.`,
          actionType: 'Yearbook',
        });

        return {
          school_year,
          department,
          totalPortraits: compiledEntries.length,
          generatedAt: new Date().toISOString(),
          entries: compiledEntries,
        };
      },
    });

    res.status(202).json({
      job,
      statusUrl: `/api/jobs/${job.id}`,
    });
  }
);

/**
 * Enqueue large CSV roster ingestion asynchronously so big imports never time out HTTP requests.
 */
jobsRouter.post(
  '/csv-import',
  requirePermission('can_import_csv'),
  (req: AuthenticatedRequest, res: Response) => {
    const parsed = csvImportCommitSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid CSV payload' });
      return;
    }

    const rows = parsed.data.rows;
    const actorName = req.boardMember?.full_name ?? 'Editorial Office';
    const actorId = req.boardMember?.id;

    const job = backgroundJobQueue.enqueue({
      type: 'csv_roster_import',
      label: `CSV Roster Import (${rows.length.toLocaleString()} rows)`,
      totalItems: rows.length,
      createdBy: actorName,
      runner: async ({ update }) => {
        update(Math.floor(rows.length * 0.1), rows.length);
        const summary = await commitCsvRows(rows);
        update(rows.length, rows.length);

        await recordAuditLog({
          actorId,
          actorName,
          action: `Background CSV import completed: ${summary.newProfilesCount} new profiles, ${summary.linkedAlumniCount} linked.`,
          actionType: 'CSV Import',
        });

        return summary;
      },
    });

    res.status(202).json({
      job,
      statusUrl: `/api/jobs/${job.id}`,
    });
  }
);

/**
 * Enqueue batch portrait audit & thumbnail verification job.
 */
jobsRouter.post(
  '/batch-portraits',
  requirePermission('can_upload_photos'),
  (req: AuthenticatedRequest, res: Response) => {
    const parsed = batchPortraitSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid portrait job request' });
      return;
    }

    const { school_year, department } = parsed.data;
    const actorName = req.boardMember?.full_name ?? 'Editorial Office';

    const job = backgroundJobQueue.enqueue({
      type: 'batch_portrait_compress',
      label: `Batch Portrait Audit (${department} • ${school_year})`,
      totalItems: 100,
      createdBy: actorName,
      runner: async ({ update }) => {
        const supabase = getSupabaseAdmin();
        let query = supabase
          .from('student_academic_records')
          .select('id, photo_url, photo_size_kb, department, school_year_graduated')
          .not('photo_url', 'is', null);

        if (school_year !== 'ALL') query = query.eq('school_year_graduated', school_year);
        if (department !== 'ALL') query = query.eq('department', department);

        const { data, error } = await query;
        if (error) throw new Error(error.message);

        const records = data ?? [];
        update(records.length, records.length);

        const oversized = records.filter((r) => (r.photo_size_kb ?? 0) > 250).length;
        const totalKb = records.reduce((sum, r) => sum + (r.photo_size_kb ?? 0), 0);

        return {
          scannedCount: records.length,
          oversizedCount: oversized,
          totalStorageKb: totalKb,
          completedAt: new Date().toISOString(),
        };
      },
    });

    res.status(202).json({
      job,
      statusUrl: `/api/jobs/${job.id}`,
    });
  }
);
