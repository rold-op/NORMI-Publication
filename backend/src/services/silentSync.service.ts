import { isSupabaseConfigured } from '../config/env';
import { getSupabaseAdmin } from '../config/supabaseAdmin';

interface SyncTask {
  reason: string;
  attempt: number;
}

const MAX_RETRY_ATTEMPTS = 4;
const BASE_BACKOFF_MS = 1_000;
const PERIODIC_RECONCILE_MS = 5 * 60 * 1000; // 5 minutes

class SilentBackgroundSyncService {
  private readonly queue: SyncTask[] = [];
  private isProcessing = false;
  private intervalHandle: NodeJS.Timeout | null = null;

  /**
   * Starts periodic background reconciliation silently on the server.
   * Never exposes status, progress, or errors to frontend clients.
   */
  start(): void {
    if (!isSupabaseConfigured || this.intervalHandle) return;

    // Initial warm reconciliation shortly after boot
    const bootTimer = setTimeout(() => {
      this.enqueue('server_boot_reconcile');
    }, 3_000);
    bootTimer.unref();

    this.intervalHandle = setInterval(() => {
      this.enqueue('scheduled_reconcile');
    }, PERIODIC_RECONCILE_MS);
    this.intervalHandle.unref();
  }

  /**
   * Enqueues an asynchronous background sync task (event-driven or scheduled).
   */
  enqueue(reason: string): void {
    if (!isSupabaseConfigured) return;
    // Coalesce duplicate pending tasks with the same reason
    if (this.queue.some((t) => t.reason === reason && t.attempt === 0)) return;
    this.queue.push({ reason, attempt: 0 });
    setImmediate(() => void this.drain());
  }

  private async drain(): Promise<void> {
    if (this.isProcessing) return;
    const next = this.queue.shift();
    if (!next) return;

    this.isProcessing = true;
    try {
      await this.reconcileDatabaseConsistency();
    } catch (err) {
      const nextAttempt = next.attempt + 1;
      const errMsg = err instanceof Error ? err.message : String(err);
      if (nextAttempt < MAX_RETRY_ATTEMPTS) {
        const delayMs = BASE_BACKOFF_MS * Math.pow(2, next.attempt);
        console.warn(
          `[SilentSync] Transient error during "${next.reason}" (attempt ${nextAttempt}/${MAX_RETRY_ATTEMPTS}): ${errMsg}. Retrying in ${delayMs}ms.`
        );
        const retryTimer = setTimeout(() => {
          this.queue.push({ reason: next.reason, attempt: nextAttempt });
          void this.drain();
        }, delayMs);
        retryTimer.unref();
      } else {
        console.error(
          `[SilentSync] Task "${next.reason}" failed after ${MAX_RETRY_ATTEMPTS} attempts: ${errMsg}`
        );
      }
    } finally {
      this.isProcessing = false;
      if (this.queue.length > 0) {
        setImmediate(() => void this.drain());
      }
    }
  }

  /**
   * Lightweight server-side consistency check & warm-up across core tables.
   */
  private async reconcileDatabaseConsistency(): Promise<void> {
    const supabase = getSupabaseAdmin();

    // Ensure any claimed publication_roles are reflected on editorial_board
    const { data: claimedRoles, error: rolesErr } = await supabase
      .from('publication_roles')
      .select('id, role_name, assigned_user_id')
      .not('assigned_user_id', 'is', null);

    if (rolesErr) throw new Error(rolesErr.message);

    if (claimedRoles && claimedRoles.length > 0) {
      await Promise.all(
        claimedRoles.map((role) =>
          supabase
            .from('editorial_board')
            .update({
              role: role.role_name,
              publication_role_id: role.id,
              has_completed_onboarding: true,
            })
            .eq('auth_user_id', role.assigned_user_id)
            .is('publication_role_id', null)
        )
      );
    }
  }
}

export const silentSyncService = new SilentBackgroundSyncService();
