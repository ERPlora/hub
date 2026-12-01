// Types of apps/invoice/schemas/numbering.py for the SDK; what they follow, in ./fields.d.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { InvoiceType, PageIn } from './fields';

export type NumberingStatusIn = Record<string, never>;

export interface NumberingStatusOut {
  fiscal_year: number;
  ordinary_series: number;
  rectifying_series: number;
  default_series: number;
  total_series: number;
  configured: boolean;
}

export interface GapsIn extends PageIn {
  code?: string;
  year?: number;
}

export interface GapOut {
  series_code: string;
  year: number;
  after_sequence: number;
  missing_from: number;
  next_recorded: number;
  missing_count: number;
}

export interface AllocationsIn extends PageIn {
  search?: string;
  code?: string;
  year?: number;
}

export interface AllocationOut {
  series_code: string;
  year: number;
  sequence: number;
  number: string;
  invoice_id: string;
  invoice_type: InvoiceType;
  issued_at: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'invoice.numbering.status': { input: NumberingStatusIn; output: NumberingStatusOut };
    'invoice.numbering.gaps': { input: GapsIn; output: Page<GapOut> };
    'invoice.numbering.allocations': { input: AllocationsIn; output: Page<AllocationOut> };
  }
}
