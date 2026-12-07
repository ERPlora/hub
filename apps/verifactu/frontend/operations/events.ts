// Types of apps/verifactu/schemas/events.py for the SDK; what they follow, in ./fields.
import type { Page } from '../../../../frontend/sdk-types';
import type { EventKind, PageIn, Severity, SortDir } from './fields';

export interface EventOut {
  id: string;
  created_at: string;
  kind: EventKind;
  severity: Severity;
  message: string;
  record_id: string | null;
  invoice_number: string;
}

export interface EventListIn extends PageIn {
  search?: string;
  kind?: EventKind;
  severity?: Severity;
  date_from?: string;
  date_to?: string;
  sort?: 'created_at' | 'kind' | 'severity';
  dir?: SortDir;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'verifactu.event.list': { input: EventListIn; output: Page<EventOut> };
  }
}
