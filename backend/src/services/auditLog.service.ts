import type { EditorialAuditLogDTO } from '../../../api/contracts/editorialBoard.contract';
import { getSupabaseAdmin } from '../config/supabaseAdmin';

export async function recordAuditLog(params: {
  actorId?: string | null;
  actorName: string;
  action: string;
  actionType: EditorialAuditLogDTO['action_type'];
}): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('editorial_audit_logs').insert({
    actor_id: params.actorId ?? null,
    actor_name: params.actorName,
    action: params.action,
    action_type: params.actionType,
  });

  if (error) {
    console.warn('Failed to write editorial_audit_logs entry:', error.message);
  }
}
