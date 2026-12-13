// Types of apps/printing/schemas/printers.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { Encoding, GraphicCommand, PageIn, PaperWidth, PrinterKind, PrinterState, PrintMode, SortDir, Usage } from './fields';
import type { PrinterTestOut } from './jobs';

export interface PrinterIn {
  name: string;
  kind: PrinterKind;
  address?: string;
  port?: number | null;
  paper_width?: PaperWidth;
  usage: Usage;
  is_active?: boolean;
  print_mode?: PrintMode;
  graphic_command?: GraphicCommand;
  encoding?: Encoding;
  /** `ESC t n`, 0 to 255; `null` selects none. Left out: the generic table of `encoding`. */
  code_table?: number | null;
  auto_cut?: boolean;
}

export interface PrinterRefIn {
  printer_id?: string;
  printer?: string;
}

export interface PrinterTestIn extends PrinterRefIn {
  /** The lettered test instead of the test page: one line per character set (A to E). Not for the system printer. */
  encoding_probe?: boolean;
}

export interface PrinterUpdateIn extends PrinterRefIn {
  name?: string;
  kind?: PrinterKind;
  address?: string;
  port?: number | null;
  paper_width?: PaperWidth;
  usage?: Usage;
  is_active?: boolean;
  print_mode?: PrintMode;
  graphic_command?: GraphicCommand;
  /** Its code table stays as it was unless `code_table` is sent too. */
  encoding?: Encoding;
  /** `null` selects none; left out, it does not change. */
  code_table?: number | null;
  auto_cut?: boolean;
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
  print_mode: PrintMode;
  graphic_command: GraphicCommand;
  encoding: Encoding;
  code_table: number | null;
  auto_cut: boolean;
  /** The printer id the app's print commands take: `network:<ip>:<port>`, `bluetooth:<mac>`, `usb:<queue>`, `system`. */
  target: string;
  oldest_pending_at: string | null;
  state: PrinterState;
  pending: number;
  last_printed_at: string | null;
  last_failed_at: string | null;
  last_error: string;
  /** The same error in the reader’s words. */
  last_error_text: string;
  created_at: string;
}

export interface PrinterStatusOut {
  printer: PrinterOut;
  is_default: boolean;
  pending: number;
  oldest_pending_at: string | null;
  sent: number;
  failed: number;
  /** Its jobs nobody knows whether they came out. */
  unknown: number;
}

/** The photo of a WiFi printer's configuration sheet, in base64. */
export interface PrinterSheetIn {
  content_base64: string;
}

/** What the sheet says of the network the printer gives out, or why it was not read. */
export interface PrinterSheetOut {
  /** `ap`: it gives out its own network; `sta`: it joins a router's WiFi; empty: not said. */
  mode: 'ap' | 'sta' | '';
  ssid: string;
  password: string;
  address: string;
  failure: '' | 'quota' | 'unavailable' | 'unreadable' | 'too_large';
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'printing.printer.list': { input: PrinterListIn; output: Page<PrinterOut> };
    'printing.printer.get': { input: PrinterRefIn; output: PrinterOut };
    'printing.printer.status': { input: PrinterRefIn; output: PrinterStatusOut };
    'printing.printer.create': { input: PrinterIn; output: PrinterOut };
    'printing.printer.update': { input: PrinterUpdateIn; output: PrinterOut };
    'printing.printer.test': { input: PrinterTestIn; output: PrinterTestOut };
    'printing.printer.test_drawer': { input: PrinterRefIn; output: PrinterTestOut };
    'printing.printer.read_sheet': { input: PrinterSheetIn; output: PrinterSheetOut };
  }
}
