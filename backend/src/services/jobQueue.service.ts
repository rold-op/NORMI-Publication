import crypto from 'node:crypto';

export type BackgroundJobType =
  | 'yearbook_pdf_compile'
  | 'csv_roster_import'
  | 'batch_portrait_compress'
  | 'bulk_email_notify';

export type BackgroundJobStatus = 'queued' | 'processing' | 'completed' | 'failed';

export interface BackgroundJobSnapshot {
  id: string;
  type: BackgroundJobType;
  label: string;
  status: BackgroundJobStatus;
  progress: number;
  processedItems: number;
  totalItems: number;
  createdBy: string;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  result: unknown;
  error: string | null;
}

export interface JobProgressUpdater {
  update: (processedItems: number, totalItems: number) => void;
}

interface InternalJob extends BackgroundJobSnapshot {
  runner: (updater: JobProgressUpdater) => Promise<unknown>;
}

const MAX_CONCURRENT_JOBS = 2;
const COMPLETED_JOB_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

class BackgroundJobQueue {
  private readonly jobs = new Map<string, InternalJob>();
  private readonly pendingIds: string[] = [];
  private activeCount = 0;

  enqueue(options: {
    type: BackgroundJobType;
    label: string;
    totalItems: number;
    createdBy: string;
    runner: (updater: JobProgressUpdater) => Promise<unknown>;
  }): BackgroundJobSnapshot {
    this.pruneExpiredJobs();

    const id = `job_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
    const job: InternalJob = {
      id,
      type: options.type,
      label: options.label,
      status: 'queued',
      progress: 0,
      processedItems: 0,
      totalItems: Math.max(0, options.totalItems),
      createdBy: options.createdBy,
      createdAt: new Date().toISOString(),
      startedAt: null,
      completedAt: null,
      result: null,
      error: null,
      runner: options.runner,
    };

    this.jobs.set(id, job);
    this.pendingIds.push(id);
    setImmediate(() => this.drain());

    return this.toSnapshot(job);
  }

  get(jobId: string): BackgroundJobSnapshot | null {
    const job = this.jobs.get(jobId);
    return job ? this.toSnapshot(job) : null;
  }

  list(limit = 30): BackgroundJobSnapshot[] {
    this.pruneExpiredJobs();
    return Array.from(this.jobs.values())
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit)
      .map((j) => this.toSnapshot(j));
  }

  private drain(): void {
    while (this.activeCount < MAX_CONCURRENT_JOBS && this.pendingIds.length > 0) {
      const nextId = this.pendingIds.shift();
      if (!nextId) break;
      const job = this.jobs.get(nextId);
      if (!job) continue;

      this.activeCount += 1;
      job.status = 'processing';
      job.startedAt = new Date().toISOString();

      void job
        .runner({
          update: (processed, total) => {
            job.processedItems = processed;
            job.totalItems = Math.max(total, processed);
            job.progress =
              job.totalItems > 0 ? Math.min(99, Math.round((processed / job.totalItems) * 100)) : 50;
          },
        })
        .then((result) => {
          job.status = 'completed';
          job.progress = 100;
          job.processedItems = job.totalItems;
          job.result = result;
          job.completedAt = new Date().toISOString();
        })
        .catch((err: unknown) => {
          job.status = 'failed';
          job.error = err instanceof Error ? err.message : 'Background job execution failed';
          job.completedAt = new Date().toISOString();
        })
        .finally(() => {
          this.activeCount -= 1;
          setImmediate(() => this.drain());
        });
    }
  }

  private pruneExpiredJobs(): void {
    const cutoff = Date.now() - COMPLETED_JOB_TTL_MS;
    for (const [id, job] of this.jobs.entries()) {
      if (job.completedAt && new Date(job.completedAt).getTime() < cutoff) {
        this.jobs.delete(id);
      }
    }
  }

  private toSnapshot(job: InternalJob): BackgroundJobSnapshot {
    const { runner: _runner, ...snapshot } = job;
    return snapshot;
  }
}

export const backgroundJobQueue = new BackgroundJobQueue();
