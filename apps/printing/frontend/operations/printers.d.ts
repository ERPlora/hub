// Types of apps/printing/schemas/printers.py for the SDK; what they follow, in ./fields.d.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { PageIn, PaperWidth, PrinterKind, PrinterState, SortDir, Usage } from './fields';
import type { JobOut } from './jobs';

export interface PrinterIn {
  name: string;
  kind: PrinterKind;
  address?: string;
  port?: number | null;
  paper_width?: PaperWidth;
  usage: Usage;
  is_active?: boolean;
}

export interface PrinterRefIn {
  printer_id?: string;
  printer?: string;
}

export interface PrinterUpdateIn extends PrinterRefIn {
  name?: string;
  kind?: PrinterKind;
  address?: string;
  port?: number | null;
  paper_width?: PaperWidth;
  usage?: Usage;
  is_active?: boolean;
}

export interface PrinterListIn extends PageIn {
  search?: string;
  usage?: Usage;
  kind?: PrinterKind;
  is_active?: boolean;
  sort?: 'name' | 'usage' | 'kind' | 'created_at';
  dir?: SortDir;
}

export interface PrinterOut {
  id: string;
  name: string;
  kind: PrinterKind;
  address: string;
  port: number | null;
  paper_width: number;
  usage: Usage;
  is_active: boolean;
  /** The printer id the app's print commands take: `network:<ip>:<port>`, `bluetooth:<mac>`, `usb:<queue>`, `system`. */
  target: string;
  oldest_pending_at: string | null;
  state: PrinterState;
  pending: number;
  last_printed_at: string | null;
  last_failed_at: string | null;
  last_error: string;
  created_at: string;
}

export interface PrinterStatusOut {
  printer: PrinterOut;
  is_default: boolean;
  pending: number;
  oldest_pending_at: string | null;
  sent: number;
  failed: number;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'printing.printer.list': { input: PrinterListIn; output: Page<PrinterOut> };
    'printing.printer.get': { input: PrinterRefIn; output: PrinterOut };
    'printing.printer.status': { input: PrinterRefIn; output: PrinterStatusOut };
    'printing.printer.create': { input: PrinterIn; output: PrinterOut };
    'printing.printer.update': { input: PrinterUpdateIn; output: PrinterOut };
    'printing.printer.test': { input: PrinterRefIn; output: JobOut };
  }
}
