// Types of apps/verifactu/schemas/contingency.py for the SDK; what they follow, in ./fields.
import type { Page } from '../../../../frontend/sdk-types';
import type { Environment, NoInput, PageIn, RecordRefIn, RecordStatus, RecordType, SortDir } from './fields';
import type { RecordSummaryOut, TransmitOut } from './records';

export interface QueueRowOut {
  id: string;
  invoice_number: string;
  record_type: RecordType;
  environment: Environment;
  attempts: number;
  status: RecordStatus;
  next_attempt_at: string | null;
  last_error: string;
  created_at: string;
}

export interface ContingencyListIn extends PageIn {
  search?: string;
  environment?: Environment;
  sort?: 'next_attempt_at' | 'invoice_number' | 'attempts' | 'status' | 'created_at';
  dir?: SortDir;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'verifactu.contingency.list': { input: ContingencyListIn; output: Page<QueueRowOut> };
    'verifactu.contingency.process': { input: NoInput; output: TransmitOut };
    'verifactu.contingency.retry': { input: RecordRefIn; output: RecordSummaryOut };
  }
}
