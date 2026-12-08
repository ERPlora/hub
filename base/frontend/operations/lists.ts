// Types of base/schemas/list_export.py for the SDK (`client.api.call`), written by hand: keep them in step with it and
// with `frontend/generated/operations.json`.

/** The formats a list downloads in. */
export type ListFileFormat = 'xlsx' | 'pdf' | 'csv';

/** `base.ListColumnIn`: a column of the table, with its header and, for a closed list, its words by value. */
export interface ListColumn {
  key: string;
  label: string;
  options?: Record<string, string>;
}

/** `base.ListExportIn`: the list's read and what the table has set, the format and the table's columns. A read served
 *  by GET: `params` (the list's filters, search and order) and `columns` (`ListColumn[]`) travel as JSON. */
export interface ListExportInput {
  operation: string;
  params?: string;
  format: ListFileFormat;
  title?: string;
  columns: string;
  /** Each filter set, as the list shows it, for a PDF's heading. */
  shown?: string[];
}

/** `base.ListExportOut`: the file the server wrote. */
export interface ListExportFile {
  filename: string;
  content_type: string;
  rows: number | null;
  content_base64: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'base.list.export': { input: ListExportInput; output: ListExportFile };
  }
}
