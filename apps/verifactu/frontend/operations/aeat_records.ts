// Types of apps/verifactu/schemas/aeat_records.py for the SDK; what they follow, in ./fields.
import type { Page } from '../../../../frontend/sdk-types';
import type { Environment, IssuerIn, PageIn, SortDir } from './fields';

export interface AeatRecordOut {
  id: string;
  issuer_nif: string;
  environment: Environment;
  invoice_number: string;
  issue_date: string | null;
  fingerprint: string;
  state: string;
  csv: string;
  generated_on: string | null;
  queried_at: string;
}

/** How the AEAT's query names the state of a record it holds (`EstadoRegistro`). */
export type AeatState = 'Correcto' | 'AceptadoConErrores' | 'Anulado';

export interface AeatRecordListIn extends PageIn {
  search?: string;
  state?: AeatState;
  issue_date_from?: string;
  issue_date_to?: string;
  sort?: 'generated_on' | 'invoice_number' | 'issue_date' | 'fingerprint' | 'state' | 'csv' | 'queried_at';
  dir?: SortDir;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'verifactu.aeat_record.list': { input: AeatRecordListIn; output: Page<AeatRecordOut> };
    'verifactu.aeat.query': { input: IssuerIn & { year?: number; month?: number }; output: { count: number; rows: AeatRecordOut[] } };
  }
}
