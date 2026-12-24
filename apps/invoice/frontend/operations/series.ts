// Types of apps/invoice/schemas/series.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { InvoiceType, PageIn, SortDir } from './fields';

export interface SeriesListIn extends PageIn {
  search?: string;
  code?: string;
  invoice_type?: InvoiceType;
  year?: number;
  is_active?: boolean;
  is_default?: boolean;
  sort?: 'code' | 'name' | 'invoice_type' | 'year' | 'current_number' | 'prefix' | 'is_active' | 'is_default';
  dir?: SortDir;
}

export interface SeriesOut {
  id: string;
  code: string;
  name: string;
  display_name: string;
  invoice_type: InvoiceType;
  year: number;
  prefix: string;
  format: string;
  current_number: number;
  next_number: string;
  format_locked: boolean;
  is_active: boolean;
  is_default: boolean;
}

export interface SeriesCreateIn {
  code: string;
  name?: string;
  invoice_type: InvoiceType;
  year: number;
  prefix?: string;
  format?: string;
  next_number?: number;
  is_active?: boolean;
  is_default?: boolean;
}

export interface SeriesUpdateIn {
  series_id: string;
  name?: string;
  prefix?: string;
  format?: string;
  next_number?: number;
  is_active?: boolean;
  is_default?: boolean;
}

export interface SeriesPeekIn {
  series_id?: string;
  code?: string;
  year?: number;
}

/** What the edit window of a series has typed, for the number it would give before it is saved. */
export interface SeriesPreviewIn {
  series_id: string;
  prefix: string;
  format: string;
  next_number: number;
}

/** One series as the Series screen shows it, and how it is named outside it. */
export interface SeriesDetailOut extends SeriesOut {
  /** In the reader's language: «FACT · 2026 · Invoices». */
  label: string;
}

export interface SeriesPeekOut {
  series_id: string;
  code: string;
  year: number;
  next_sequence: number;
  next_number: string;
  format_locked: boolean;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'invoice.series.list': { input: SeriesListIn; output: Page<SeriesOut> };
    'invoice.series.peek_next': { input: SeriesPeekIn; output: SeriesPeekOut };
    'invoice.series.get': { input: SeriesPeekIn; output: SeriesDetailOut };
    'invoice.series.preview': { input: SeriesPreviewIn; output: SeriesPeekOut };
    'invoice.series.create': { input: SeriesCreateIn; output: SeriesOut };
    'invoice.series.update': { input: SeriesUpdateIn; output: SeriesOut };
  }
}
