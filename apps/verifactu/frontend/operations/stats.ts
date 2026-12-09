// Types of apps/verifactu/schemas/stats.py for the SDK; what they follow, in ./fields.
import type { Environment, NoInput, RecordStatus } from './fields';
import type { EventOut } from './events';

declare module '@erplora/ui/sdk' {
  interface Operations {
    'verifactu.stats.compliance_summary': { input: NoInput; output: { not_in_aeat_count: number; queued_count: number; rejected_count: number; in_aeat_count: number; total: number; environment: Environment } };
    'verifactu.stats.records_by_status': { input: NoInput; output: { rows: { status: RecordStatus; label: string; total: number }[] } };
    'verifactu.stats.contingency_summary': { input: NoInput; output: { queued_count: number; overdue_count: number; severity: 'ok' | 'warning' | 'danger' } };
    'verifactu.stats.events_recent': { input: { limit?: number }; output: { rows: EventOut[] } };
  }
}
