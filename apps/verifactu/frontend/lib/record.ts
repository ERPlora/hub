// What the VeriFactu screens say about a record, the same in the list, the detail and the queue: the closed lists
// the server knows (apps/verifactu/models.py) and the tone of a status, an environment and a severity.
import type { StatusPillTone } from '@erplora/ui/components';

import type { AeatRecordListIn, ChainStatusOut, EventOut, RecordListIn, RecordRowOut } from '../../../../frontend/generated/operation-types/verifactu';

export const STATUSES: readonly RecordRowOut['status'][] = ['pending', 'sent', 'accepted', 'accepted_with_errors', 'rejected'];
export const RECORD_TYPES: readonly RecordRowOut['record_type'][] = ['alta', 'anulacion'];
export const ENVIRONMENTS: readonly ChainStatusOut['environment'][] = ['testing', 'production'];
export const INVOICE_TYPES: readonly NonNullable<RecordListIn['invoice_type']>[] = ['F1', 'F2', 'F3', 'R1', 'R2', 'R3', 'R4', 'R5'];
/** The states the AEAT's query gives a record it holds, as it names them. */
export const AEAT_STATES: readonly NonNullable<AeatRecordListIn['state']>[] = ['Correcto', 'AceptadoConErrores', 'Anulado'];
export const SEVERITIES: readonly EventOut['severity'][] = ['debug', 'info', 'warning', 'error', 'critical'];
export const EVENT_KINDS: readonly EventOut['kind'][] = [
  'record_created',
  'deferred',
  'accepted',
  'accepted_with_errors',
  'failed',
  'queue_processed',
  'queue_retried',
  'chain_valid',
  'chain_broken',
  'aeat_queried',
  'chain_recovered',
  'connection_test',
  'config_changed',
];

const STATUS_TONES: Record<RecordRowOut['status'], StatusPillTone> = {
  pending: 'warning',
  sent: 'info',
  accepted: 'success',
  accepted_with_errors: 'warning',
  rejected: 'danger',
};
const SEVERITY_TONES: Record<EventOut['severity'], StatusPillTone> = {
  debug: 'neutral',
  info: 'info',
  warning: 'warning',
  error: 'danger',
  critical: 'danger',
};

/** Green in the AEAT, amber waiting (or with errors), red rejected. */
export function statusTone(status: RecordRowOut['status']): StatusPillTone {
  return STATUS_TONES[status] ?? 'neutral';
}

/** Production is what counts before the tax agency: it stands out. */
export function environmentTone(environment: ChainStatusOut['environment']): StatusPillTone {
  return environment === 'production' ? 'success' : 'neutral';
}

export function severityTone(severity: EventOut['severity']): StatusPillTone {
  return SEVERITY_TONES[severity] ?? 'neutral';
}

/** A fingerprint cut for a table (its head and its tail); nothing is «—». */
export function short(fingerprint: string): string {
  if (!fingerprint) return '—';
  return fingerprint.length > 24 ? `${fingerprint.slice(0, 10)}…${fingerprint.slice(-10)}` : fingerprint;
}
