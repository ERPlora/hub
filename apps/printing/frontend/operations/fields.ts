// Types of the printing app's operations for the SDK (`useLive`, `useCommand`), one module per module of
// apps/printing/schemas/; this one, of fields.py. Written by hand from its schemas/ as `frontend/sdk-types.ts` is:
// nothing generates them from `/api/openapi.json`. Keep each in step with its schemas/ module and
// `frontend/generated/operations.json`. One input per operation (ninja's parity), no path parameters; ISO 8601 dates.

export type SortDir = 'asc' | 'desc';
export type Usage = 'receipt' | 'kitchen' | 'bar' | 'label';
export type PrinterKind = 'network' | 'usb' | 'bluetooth' | 'system';
export type PaperWidth = 80 | 58;
export type PrintMode = 'graphic' | 'text';
export type GraphicCommand = 'raster' | 'graphics' | 'column';
export type Encoding = 'cp437' | 'cp850' | 'cp852' | 'cp858' | 'cp1252' | 'utf8';
export type PrinterState = 'ready' | 'waiting' | 'failing' | 'inactive';
export type JobKind = 'document' | 'test_page' | 'drawer';
export type JobFormat = 'receipt' | 'a4';
/** `unknown`: nobody knows whether its paper came out; a person retries or cancels it. */
export type JobStatus = 'pending' | 'sent' | 'done' | 'failed' | 'unknown' | 'cancelled';
/** What reached the printer of a job that did not print: nothing, or part of it. */
export type Delivery = 'not_sent' | 'unknown';
export type DocumentType =
  | 'receipt'
  | 'kitchen_order'
  | 'invoice'
  | 'delivery_note'
  | 'barcode_label'
  | 'cash_session_report'
  | 'prebill'
  | 'qr_card'
  | 'generic';

export interface PageIn {
  limit?: number;
  offset?: number;
}

export type EmptyIn = Record<string, never>;
