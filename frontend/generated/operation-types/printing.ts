// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface CoverageIn {
  /** The function: receipt, kitchen, bar or label. */
  usage: 'receipt' | 'kitchen' | 'bar' | 'label';
}

export interface CoverageOut {
  /** The function asked about. */
  usage: 'receipt' | 'kitchen' | 'bar' | 'label';
  /** A device set up here (not retired) reaches an active printer of this function on receipt paper: its papers come out, whether that device is on right now or not. */
  configured: boolean;
  /** Its jobs that have waited a minute or more that nothing prints: their printer is reached by no device seen in the last 90 s, they wait for a printer of their function and paper that none reaches, or the device is on but their printer does not answer (switched off, off the network). */
  count: number;
  /** Why they do not come out when the device is on but their printer does not answer: what the device said, in the reader's language (the bell says it instead of asking to open the ERPlora app). Null otherwise. */
  body: string | null;
}

export interface DeviceHealthOut {
  /** The function asked about. */
  usage: 'receipt' | 'kitchen' | 'bar' | 'label';
  /** ok: a device set up here that reaches an active printer of this function on receipt paper gave news in the last 90 s, and that printer answers; no_signal: there is such a device, but none gave news in the last 90 s, or the printers it reaches do not answer; not_configured: there is none. */
  state: 'ok' | 'no_signal' | 'not_configured';
  /** With no_signal while such a device is on: why its printer does not answer, in the reader's language (the last error the device said). Null otherwise. */
  printer_error: string | null;
}

export interface DeviceListIn {
  /** Rows per page, 1 to 100. */
  limit?: number;
  /** Rows to skip. */
  offset?: number;
}

export interface DeviceOut {
  /** The device's registration id. The device's own id is never shown: it proves the device. */
  id: string;
  /** Its name, as the business calls it (Counter till). */
  name: string;
  /** The printers it reaches and prints for, by name. */
  printers: DevicePrinterOut[];
  /** When it was set up to print. */
  registered_at: string;
  /** Who set it up. */
  registered_by: string;
  /** When it last gave news: set up from it, connected to print (each beat) or asked for a job; none = never yet. Without news for 90 s it counts as off. */
  last_seen_at: string | null;
  /** It is the device asking. */
  this_device: boolean;
  /** Its session was closed because someone entered on another device and the plan covers no more devices at a time: it prints nothing until someone enters on it again. */
  signed_out: boolean;
}

export interface DevicePrinterOut {
  /** The printer's id. */
  id: string;
  /** Its name. */
  name: string;
  /** What it prints. */
  usage: 'receipt' | 'kitchen' | 'bar' | 'label';
  /** It takes jobs. */
  is_active: boolean;
}

export interface DeviceRefIn {
  /** The device's registration id (printing.device.list). */
  device_id: string;
}

export interface DeviceRegisterIn {
  /** The device's name, as the business calls it: Counter till, Kitchen tablet. */
  name: string;
  /** The active printers this device reaches and prints for (their ids). */
  printers: string[];
}

export interface DeviceUpdateIn {
  /** The device's registration id (printing.device.list). */
  device_id: string;
  /** Its new name. */
  name?: string | null;
  /** The active printers it reaches from now on (their ids). */
  printers?: string[] | null;
}

export interface EncodingCandidateOut {
  /** The letter its line starts with on the paper. */
  label: string;
  /** The character set of its line. */
  encoding: 'cp437' | 'cp850' | 'cp852' | 'cp858' | 'cp1252' | 'utf8';
  /** The n of ESC t n its line selects; null: none. */
  code_table: number | null;
}

export interface HostJobOut {
  /** The job's id: what the device confirms. */
  id: string;
  /** document → erplora_print (or print_document for a4); test_page → erplora_test_print; drawer → erplora_open_drawer. */
  kind: 'document' | 'test_page' | 'drawer';
  /** The printer it goes to. */
  printer_id: string;
  /** The printer id the app's commands take (network:<ip>:<port>…). */
  target: string;
  /** The printer's paper, 80 or 58 mm. */
  paper_width: 80 | 58;
  /** The printer's print profile, what the app composes the paper with; none for the system printer. */
  profile: PrintProfileOut | null;
  /** The document type the app's renderer paints. */
  document_type: '' | 'receipt' | 'kitchen_order' | 'invoice' | 'delivery_note' | 'barcode_label' | 'cash_session_report' | 'prebill' | 'qr_card' | 'generic';
  /** The structured document (the renderer's data): the first copy. */
  document: Record<string, unknown>;
  /** What every copy after the first prints: a receipt or an invoice marked duplicate (it is no second original), any other document as it is; none with one copy. */
  copy_document: Record<string, unknown> | null;
  /** receipt or a4. */
  format: 'receipt' | 'a4';
  /** The A4 page (a4 only). */
  html: string;
  /** Times to print it. */
  copies: number;
  /** Open the drawer after printing. */
  open_drawer: boolean;
  /** Times it has been handed out, this one included. */
  attempts: number;
  /** When the device's time to answer runs out: past it, nobody knows whether it printed and the job is left unknown, for a person to print it again or discard it. */
  leased_until: string;
}

export interface JobAckOut {
  /** The answer was taken; false = the job was no longer the device's (it went back to the queue, was retried or cancelled). */
  confirmed: boolean;
  /** The job as it is now. */
  job: JobOut;
}

export interface JobCancelIn {
  /** The job's id. */
  job_id?: string | null;
  /** The number of its document (T-000123), when the id is not known: its newest job. */
  reference?: string | null;
  /** Why it is cancelled (optional). */
  reason?: string;
}

export interface JobClaimIn {
  /** The printers this device reaches (their ids): the ones it was set up with. */
  printers: string[];
  /** The device's own id (its deviceId): what proves it is the device set up to print here. */
  device: string;
}

export interface JobClaimOut {
  /** The next job for this device; none = nothing waiting (idle). */
  job: HostJobOut | null;
}

export interface JobCompleteIn {
  /** The job the device printed. */
  job_id: string;
  /** The own id of the device that printed it: the one that took it. */
  device: string;
  /** The hand-out it printed (the `attempts` it was given). */
  attempt: number;
}

export interface JobCreateIn {
  /** Idempotency key of the caller (sale-<id>-receipt): two requests with the same key are one job. Without it, a new one. */
  job_key?: string | null;
  /** Which document it is: one of those the printer knows how to paint. */
  document_type: 'receipt' | 'kitchen_order' | 'invoice' | 'delivery_note' | 'barcode_label' | 'cash_session_report' | 'prebill' | 'qr_card' | 'generic';
  /** The structured document (never HTML for a receipt printer), with the fields the printer reads: a receipt has business_name, receipt_id, items [{name, quantity, total}], subtotal, tax_amount, total, payment_method, qr_data…; a barcode_label has product_name, barcode, price and price_per (what the price is for, «kg» or «100 g»; empty for one unit); a qr_card has title (the table), detail (its zone), scan (what scanning does) and qr_data (the address its code opens). Amounts in units (12.50). */
  document?: Record<string, PydanticJsonValue>;
  /** receipt (a thermal printer) or a4 (the computer's printer). */
  format?: 'receipt' | 'a4';
  /** The whole A4 page, for an a4 job only (no scripts, at most 2 MB). */
  html?: string | null;
  /** The function that prints it; without it, from the document: kitchen_order → kitchen, barcode_label → label, the rest → receipt. */
  usage?: 'receipt' | 'kitchen' | 'bar' | 'label' | null;
  /** A given printer, by its id or its name as the business named it; never its function (usage). */
  printer?: string | null;
  /** Copies, 1 to 5; without it, the settings' receipt copies for a receipt, else 1. Every copy after the first of a receipt or an invoice prints as a duplicate. */
  copies?: number | null;
  /** The amounts' currency (ISO 4217), for their decimals; without it, the business's. */
  currency?: string | null;
  /** The print by itself at checkout: it follows «print the receipt at checkout» and «open the drawer at checkout» of the settings. */
  automatic?: boolean;
  /** With automatic: false keeps the drawer shut whatever the settings (a checkout with no cash). */
  open_drawer?: boolean;
  /** The app that asks for it (sale). */
  source_app?: string | null;
  /** The document it is, as a person reads it (T-000123). */
  source_ref?: string | null;
}

export interface JobCreateOut {
  /** The job queued (or the one already queued with that key); none = nothing. */
  job: JobOut | null;
  /** A job with that key was already in the queue: nothing new was queued. */
  duplicate: boolean;
  /** Why the receipt was not queued: the business does not print it at checkout. */
  skipped: 'print_on_sale_off' | null;
  /** True: nothing has printed it yet, as no device that prints its printer is on now (none is set up in Printing › Devices, or the ones there gave no news in the last 90 s): it waits in the queue and prints once one is. */
  waits_for_device: boolean;
}

export interface JobFailIn {
  /** The job the device could not print. */
  job_id: string;
  /** The own id of the device that could not print it: the one that has it. */
  device: string;
  /** The hand-out that failed (the `attempts` it was given). */
  attempt: number;
  /** Why, as the device says it (cut at 500 characters). */
  error: string;
  /** not_sent: nothing reached the printer, the job goes back to the queue. unknown: part of it was written before the printer cut off, nobody knows whether it printed and it is left for a person. */
  delivery?: 'not_sent' | 'unknown';
}

export interface JobListIn {
  /** Rows per page, 1 to 100. */
  limit?: number;
  /** Rows to skip. */
  offset?: number;
  /** Part of the document's number or title. */
  search?: string | null;
  /** Only the jobs in this state. */
  status?: 'pending' | 'sent' | 'done' | 'failed' | 'unknown' | 'cancelled' | null;
  /** Only the jobs of this function. */
  usage?: 'receipt' | 'kitchen' | 'bar' | 'label' | null;
  /** Only the jobs of this printer. */
  printer_id?: string | null;
  /** Order by. */
  sort?: 'created_at' | 'status' | 'usage' | 'attempts';
  /** Ascending or descending. */
  dir?: 'asc' | 'desc';
}

export interface JobOut {
  /** The job's id. */
  id: string;
  /** Its idempotency key. */
  job_key: string;
  /** document, test_page or drawer (open the drawer only). */
  kind: 'document' | 'test_page' | 'drawer';
  /** The document (empty for a test page or the drawer). */
  document_type: '' | 'receipt' | 'kitchen_order' | 'invoice' | 'delivery_note' | 'barcode_label' | 'cash_session_report' | 'prebill' | 'qr_card' | 'generic';
  /** What names it: the number of its document (T-000123) or its title. */
  reference: string;
  /** How the queue titles it, in the reader's language: its document and its number («Receipt T-000123»), or what it is when it has none («Open the drawer»). */
  label: string;
  /** receipt or a4. */
  format: 'receipt' | 'a4';
  /** The function that prints it. */
  usage: 'receipt' | 'kitchen' | 'bar' | 'label';
  /** Its printer; none = the first device with a printer of its function. */
  printer_id: string | null;
  /** Its printer's name. */
  printer_name: string | null;
  /** Copies. */
  copies: number;
  /** The drawer opens after it prints. */
  open_drawer: boolean;
  /** pending (queued), sent (a device has it), done (printed), failed (gave up after 5 hand-outs), unknown (nobody knows whether it printed: the printer cut off halfway, or the device did not answer in time; never handed out again by itself, a person prints it again or cancels it) or cancelled. */
  status: 'pending' | 'sent' | 'done' | 'failed' | 'unknown' | 'cancelled';
  /** Times a device took it. */
  attempts: number;
  /** Sent: the device must answer before this moment. */
  leased_until: string | null;
  /** Sent and with no answer past its 90 s. */
  stale: boolean;
  /** It can be sent back to the queue (queued, failed, unknown, or sent with no answer). */
  retryable: boolean;
  /** It can be cancelled (queued, failed, unknown, or sent with no answer). */
  cancellable: boolean;
  /** The name of the device that took it last (never its own id). */
  device: string;
  /** Its last error, as the device said it. */
  last_error: string;
  /** The app that asked for it. */
  source_app: string;
  /** When it was asked for. */
  created_at: string;
  /** Who asked for it. */
  created_by: string;
  /** No person did it (created_by): the platform (the system, an automation, a recovery). */
  created_by_platform: boolean;
  /** When a device took it last. */
  sent_at: string | null;
  /** When it printed. */
  printed_at: string | null;
  /** When it last failed. */
  failed_at: string | null;
  /** When it was last sent back to the queue. */
  retried_at: string | null;
  /** Who sent it back. */
  retried_by: string;
  /** No person did it (retried_by): the platform (the system, an automation, a recovery). */
  retried_by_platform: boolean;
  /** When it was cancelled. */
  cancelled_at: string | null;
  /** Who cancelled it. */
  cancelled_by: string;
  /** No person did it (cancelled_by): the platform (the system, an automation, a recovery). */
  cancelled_by_platform: boolean;
  /** Why. */
  cancel_reason: string;
  /** Why it is where it is, in the reader's words: who cancelled it and why, who sent it again, that the device did not answer, or its last error; empty when there is nothing to say. */
  detail: string;
}

export interface JobRefIn {
  /** The job's id. */
  job_id?: string | null;
  /** The number of its document (T-000123), when the id is not known: its newest job. */
  reference?: string | null;
}

export interface JobSummaryOut {
  /** Each function, receipts, kitchen, bar and labels, in that order. */
  usages: UsageSummary[];
  /** Jobs waiting, every function. */
  pending: number;
  /** Jobs a device has and has not confirmed, every function. */
  sent: number;
  /** Failed jobs, every function. */
  failed: number;
  /** Unknown jobs, every function: nobody knows whether they printed. */
  unknown: number;
}

export interface Page_DeviceOut_ {
  /** The rows of this page. */
  rows: DeviceOut[];
  /** Rows that match, in every page. */
  total: number;
  /** Rows per page asked. */
  limit: number;
  /** Rows skipped. */
  offset: number;
}

export interface Page_JobOut_ {
  /** The rows of this page. */
  rows: JobOut[];
  /** Rows that match, in every page. */
  total: number;
  /** Rows per page asked. */
  limit: number;
  /** Rows skipped. */
  offset: number;
}

export interface Page_PrinterOut_ {
  /** The rows of this page. */
  rows: PrinterOut[];
  /** Rows that match, in every page. */
  total: number;
  /** Rows per page asked. */
  limit: number;
  /** Rows skipped. */
  offset: number;
}

export interface PrintProfileOut {
  /** Its paper, 80 or 58 mm. */
  paper_width: 80 | 58;
  /** graphic (the paper as an image) or text (the text in its character set). */
  print_mode: 'graphic' | 'text';
  /** The command that draws the image: raster (GS v 0), graphics (GS ( L) or column (ESC *). */
  graphic_command: 'raster' | 'graphics' | 'column';
  /** The character set of the text. */
  encoding: 'cp437' | 'cp850' | 'cp852' | 'cp858' | 'cp1252' | 'utf8';
  /** The n of ESC t n the app selects before the text; null: none. */
  code_table: number | null;
  /** Cut the paper at the end. */
  auto_cut: boolean;
}

export interface PrinterIn {
  /** The printer's name, e.g. Till or Kitchen. */
  name: string;
  /** How it is connected: network (IP), usb (the computer's print queue), bluetooth (paired) or system (the computer's own A4 printer). */
  kind: 'network' | 'usb' | 'bluetooth' | 'system';
  /** network: its IP or network name (192.168.1.100); bluetooth: its MAC (AA:BB:CC:DD:EE:FF); usb: the name of its print queue; system: empty. */
  address?: string;
  /** network only: its port, 9100 when not given. */
  port?: number | null;
  /** Its paper: 80 or 58 mm, sent to the ERPlora app with every job (ignored by the system printer). */
  paper_width?: 80 | 58;
  /** What it prints: receipt (receipts, invoices, bills, cash reports), kitchen, bar or label. */
  usage: 'receipt' | 'kitchen' | 'bar' | 'label';
  /** It takes jobs. */
  is_active?: boolean;
  /** How the ERPlora app prints on it: graphic (the paper as an image) or text (the text in its character set). */
  print_mode?: 'graphic' | 'text';
  /** The command that draws the image in graphic mode: raster, graphics or column. */
  graphic_command?: 'raster' | 'graphics' | 'column';
  /** The character set of its text. */
  encoding?: 'cp437' | 'cp850' | 'cp852' | 'cp858' | 'cp1252' | 'utf8';
  /** The code table the app selects before the text (ESC t n, 0 to 255); null selects none. Left out: the generic table of its character set. */
  code_table?: number | null;
  /** It cuts the paper at the end. */
  auto_cut?: boolean;
}

export interface PrinterListIn {
  /** Rows per page, 1 to 100. */
  limit?: number;
  /** Rows to skip. */
  offset?: number;
  /** Part of the printer's name or address. */
  search?: string | null;
  /** Only the printers of this function. */
  usage?: 'receipt' | 'kitchen' | 'bar' | 'label' | null;
  /** Only the printers of this connection. */
  kind?: 'network' | 'usb' | 'bluetooth' | 'system' | null;
  /** Only active (or inactive) printers. */
  is_active?: boolean | null;
  /** Order by. */
  sort?: 'name' | 'usage' | 'kind' | 'created_at';
  /** Ascending or descending. */
  dir?: 'asc' | 'desc';
}

export interface PrinterOut {
  /** The printer's id. */
  id: string;
  /** Its name. */
  name: string;
  /** Its connection. */
  kind: 'network' | 'usb' | 'bluetooth' | 'system';
  /** Its address (empty for the system printer). */
  address: string;
  /** Its port (network only). */
  port: number | null;
  /** Its paper, 80 or 58 mm. */
  paper_width: 80 | 58;
  /** What it prints. */
  usage: 'receipt' | 'kitchen' | 'bar' | 'label';
  /** It takes jobs. */
  is_active: boolean;
  /** How the ERPlora app prints on it: graphic or text. */
  print_mode: 'graphic' | 'text';
  /** The command that draws the image in graphic mode. */
  graphic_command: 'raster' | 'graphics' | 'column';
  /** The character set of its text. */
  encoding: 'cp437' | 'cp850' | 'cp852' | 'cp858' | 'cp1252' | 'utf8';
  /** The code table the app selects before the text; null: none. */
  code_table: number | null;
  /** It cuts the paper at the end. */
  auto_cut: boolean;
  /** The printer id the ERPlora app's print commands take: network:<ip>:<port>, bluetooth:<mac>, usb:<queue> or system. */
  target: string;
  /** When its oldest waiting job was queued. */
  oldest_pending_at: string | null;
  /** ready; waiting (a job queued for over a minute); failing (its last attempt failed); inactive. */
  state: 'ready' | 'waiting' | 'failing' | 'inactive';
  /** Its jobs waiting in the queue. */
  pending: number;
  /** When it last printed. */
  last_printed_at: string | null;
  /** When it last failed. */
  last_failed_at: string | null;
  /** Its last error, as the device said it. */
  last_error: string;
  /** The same error in the reader's words. */
  last_error_text: string;
  /** When it was added. */
  created_at: string;
}

export interface PrinterRefIn {
  /** The printer's id. */
  printer_id?: string | null;
  /** Its name as the business named it, when the id is not known; never its function: a printer said by its function («the kitchen one») is the one of that function in printing.printer.list. */
  printer?: string | null;
}

export interface PrinterSheetIn {
  /** The photo of the printer's configuration sheet, as the device took it, in base64. */
  content_base64: string;
}

export interface PrinterSheetOut {
  /** `ap`: the printer gives out its own network; `sta`: it joins a router's WiFi; empty: not said. */
  mode: 'ap' | 'sta' | '';
  /** The network the printer gives out; empty when the sheet does not say it. */
  ssid: string;
  /** That network's key; empty when it has none or the sheet hides it. */
  password: string;
  /** The printer's address on its own network; empty when the sheet does not say it. */
  address: string;
  /** Why the sheet was not read: the month's messages are used up, the assistant did not answer, nothing of a printer's sheet was found, or the photo is too large; empty when it was read. */
  failure: '' | 'quota' | 'unavailable' | 'unreadable' | 'too_large';
}

export interface PrinterStatusOut {
  /** The printer, with its state. */
  printer: PrinterOut;
  /** It is the printer of its function in the settings. */
  is_default: boolean;
  /** Its jobs waiting in the queue. */
  pending: number;
  /** When the oldest of them was queued. */
  oldest_pending_at: string | null;
  /** Its jobs sent to a device and not confirmed yet. */
  sent: number;
  /** Its failed jobs, waiting to be retried or cancelled. */
  failed: number;
  /** Its unknown jobs: nobody knows whether they printed (the printer cut off halfway, or the device did not answer in time); they wait for a person to print them again or cancel them. */
  unknown: number;
}

export interface PrinterTestIn {
  /** The printer's id. */
  printer_id?: string | null;
  /** Its name as the business named it, when the id is not known; never its function: a printer said by its function («the kitchen one») is the one of that function in printing.printer.list. */
  printer?: string | null;
  /** Print the lettered test instead of the test page: one line per character set (A to E), for the person to say which shows «€» right. Not for the system printer. */
  encoding_probe?: boolean;
}

/** The test page (or the drawer test) queued for its printer. */
export interface PrinterTestOut {
  /** The job's id. */
  id: string;
  /** Its idempotency key. */
  job_key: string;
  /** document, test_page or drawer (open the drawer only). */
  kind: 'document' | 'test_page' | 'drawer';
  /** The document (empty for a test page or the drawer). */
  document_type: '' | 'receipt' | 'kitchen_order' | 'invoice' | 'delivery_note' | 'barcode_label' | 'cash_session_report' | 'prebill' | 'qr_card' | 'generic';
  /** What names it: the number of its document (T-000123) or its title. */
  reference: string;
  /** How the queue titles it, in the reader's language: its document and its number («Receipt T-000123»), or what it is when it has none («Open the drawer»). */
  label: string;
  /** receipt or a4. */
  format: 'receipt' | 'a4';
  /** The function that prints it. */
  usage: 'receipt' | 'kitchen' | 'bar' | 'label';
  /** Its printer; none = the first device with a printer of its function. */
  printer_id: string | null;
  /** Its printer's name. */
  printer_name: string | null;
  /** Copies. */
  copies: number;
  /** The drawer opens after it prints. */
  open_drawer: boolean;
  /** pending (queued), sent (a device has it), done (printed), failed (gave up after 5 hand-outs), unknown (nobody knows whether it printed: the printer cut off halfway, or the device did not answer in time; never handed out again by itself, a person prints it again or cancels it) or cancelled. */
  status: 'pending' | 'sent' | 'done' | 'failed' | 'unknown' | 'cancelled';
  /** Times a device took it. */
  attempts: number;
  /** Sent: the device must answer before this moment. */
  leased_until: string | null;
  /** Sent and with no answer past its 90 s. */
  stale: boolean;
  /** It can be sent back to the queue (queued, failed, unknown, or sent with no answer). */
  retryable: boolean;
  /** It can be cancelled (queued, failed, unknown, or sent with no answer). */
  cancellable: boolean;
  /** The name of the device that took it last (never its own id). */
  device: string;
  /** Its last error, as the device said it. */
  last_error: string;
  /** The app that asked for it. */
  source_app: string;
  /** When it was asked for. */
  created_at: string;
  /** Who asked for it. */
  created_by: string;
  /** No person did it (created_by): the platform (the system, an automation, a recovery). */
  created_by_platform: boolean;
  /** When a device took it last. */
  sent_at: string | null;
  /** When it printed. */
  printed_at: string | null;
  /** When it last failed. */
  failed_at: string | null;
  /** When it was last sent back to the queue. */
  retried_at: string | null;
  /** Who sent it back. */
  retried_by: string;
  /** No person did it (retried_by): the platform (the system, an automation, a recovery). */
  retried_by_platform: boolean;
  /** When it was cancelled. */
  cancelled_at: string | null;
  /** Who cancelled it. */
  cancelled_by: string;
  /** No person did it (cancelled_by): the platform (the system, an automation, a recovery). */
  cancelled_by_platform: boolean;
  /** Why. */
  cancel_reason: string;
  /** Why it is where it is, in the reader's words: who cancelled it and why, who sent it again, that the device did not answer, or its last error; empty when there is nothing to say. */
  detail: string;
  /** True: nothing has printed it yet, as no device that prints its printer is on now (none is set up in Printing › Devices, or the ones there gave no news in the last 90 s): it waits in the queue and prints once one is. */
  waits_for_device: boolean;
  /** With the lettered test, its lines in order: the one that shows «€» right gives the encoding and code_table to set the printer to text with (printing.printer.update); with none, the printer goes back to graphic (print_mode graphic). Null otherwise. */
  encoding_probe: EncodingCandidateOut[] | null;
}

export interface PrinterUpdateIn {
  /** The printer's id. */
  printer_id?: string | null;
  /** Its name as the business named it, when the id is not known; never its function: a printer said by its function («the kitchen one») is the one of that function in printing.printer.list. */
  printer?: string | null;
  /** Its new name. */
  name?: string | null;
  /** Its new connection. */
  kind?: 'network' | 'usb' | 'bluetooth' | 'system' | null;
  /** Its new address (see printing.printer.create). */
  address?: string | null;
  /** Its new port (network only). */
  port?: number | null;
  /** Its new paper: 80 or 58 mm. */
  paper_width?: 80 | 58 | null;
  /** Its new function. */
  usage?: 'receipt' | 'kitchen' | 'bar' | 'label' | null;
  /** Activate (true) or deactivate (false) it. */
  is_active?: boolean | null;
  /** Its new print mode. */
  print_mode?: 'graphic' | 'text' | null;
  /** Its new graphic command. */
  graphic_command?: 'raster' | 'graphics' | 'column' | null;
  /** Its new character set; its code table stays as it was unless it is sent too. */
  encoding?: 'cp437' | 'cp850' | 'cp852' | 'cp858' | 'cp1252' | 'utf8' | null;
  /** Its new code table; null selects none. Sent only to change it. */
  code_table?: number | null;
  /** Cut the paper at the end (true) or not (false). */
  auto_cut?: boolean | null;
}

export interface ReceiptsHereOut {
  /** The device asking may print the bill and the receipt: always while the settings let any device, else only one set up with an active receipt printer of its own. */
  allowed: boolean;
}

export interface SettingsOut {
  /** The receipt prints by itself when a sale is charged. */
  print_receipt_on_sale: boolean;
  /** The drawer opens with the receipt when a sale is charged. */
  open_drawer_on_sale: boolean;
  /** The receipts, table bills and invoices carry the business's logo, when it has one; never the kitchen orders. */
  print_logo: boolean;
  /** Any device prints the bill and the receipt; false = only a device set up with an active receipt printer of its own: the others are refused them, and the kitchen order still prints. */
  any_device_prints_receipts: boolean;
  /** Copies of each receipt, 1 to 3. */
  receipt_copies: number;
  /** The printer of the receipts; none = the first active one. */
  receipt_printer_id: string | null;
  /** The printer of the kitchen; none = the first active one. */
  kitchen_printer_id: string | null;
  /** The printer of the bar; none = the first active one. */
  bar_printer_id: string | null;
  /** The printer of the labels; none = the first active one. */
  label_printer_id: string | null;
  /** When they were last saved; none = the factory values. */
  updated_at: string | null;
}

export interface SettingsPatchIn {
  /** Print the receipt by itself at checkout. */
  print_receipt_on_sale?: boolean | null;
  /** Open the drawer with the receipt at checkout. */
  open_drawer_on_sale?: boolean | null;
  /** Print the business's logo on the receipts, table bills and invoices. */
  print_logo?: boolean | null;
  /** Let any device print the bill and the receipt; false = only a device set up with its own receipt printer. */
  any_device_prints_receipts?: boolean | null;
  /** Copies of each receipt, 1 to 3. */
  receipt_copies?: number | null;
  /** The receipts' printer by its id or name; null = the first active one. */
  receipt_printer?: string | null;
  /** The kitchen's printer by its id or name; null = the first active one. */
  kitchen_printer?: string | null;
  /** The bar's printer by its id or name; null = the first active one. */
  bar_printer?: string | null;
  /** The labels' printer by its id or name; null = the first active one. */
  label_printer?: string | null;
}

export interface UsageSummary {
  /** The function. */
  usage: 'receipt' | 'kitchen' | 'bar' | 'label';
  /** Its active printers. */
  printers: number;
  /** The printer chosen for it in the settings, if any. */
  default_printer: string | null;
  /** Where its next job goes from the device that asks: a receipt to that device's own receipt printer if any; else the chosen one if active, else its first active one by name; none if no active printer has the function. */
  prints_on: string | null;
  /** Its jobs waiting. */
  pending: number;
  /** When the oldest of them was queued. */
  oldest_pending_at: string | null;
  /** Its jobs a device has and has not confirmed. */
  sent: number;
  /** Its failed jobs. */
  failed: number;
  /** Its unknown jobs: nobody knows whether they printed, and they wait for a person to print them again or cancel them. */
  unknown: number;
  /** Its jobs waiting that no device set up here can print (no device reaches their printer, or a printer of their function and paper). */
  unattended: number;
  /** Its jobs that have waited a minute or more with no device on to print them, as the bell counts them: those no device set up here prints, and those whose device gave no news in the last 90 s (off). */
  stalled: number;
  /** Its jobs that have waited a minute or more whose device is on but whose printer does not answer (switched off, off the network), waiting or being tried again: the bell counts them too. */
  printer_silent: number;
  /** Why its printer does not answer, in the reader's language, while printer_silent counts some: the last error its device said. Null otherwise. */
  printer_error: string | null;
  /** A device set up for it lost its session because someone entered on another device and the plan covers no more devices at a time: it prints nothing until someone enters on it again (not a device off). */
  signed_out: boolean;
}

export type PydanticJsonValue = unknown;

declare module '@erplora/ui/sdk' {
  interface Operations {
    'printing.device.can_print_receipts': { input: Record<string, never>; output: ReceiptsHereOut };
    /** The Home's «Set up your printer» (``configured`` of the receipts) and the bell's «Nothing is printing» (``count``): a device off and a printer that does not answer leave the same paper unprinted, and ring the same row. */
    'printing.device.coverage': { input: CoverageIn; output: CoverageOut };
    'printing.device.detail': { input: DeviceRefIn; output: DeviceOut };
    'printing.device.health': { input: CoverageIn; output: DeviceHealthOut };
    'printing.device.list': { input: DeviceListIn; output: Page_DeviceOut_ };
    'printing.device.register': { input: DeviceRegisterIn; output: DeviceOut };
    'printing.device.retire': { input: DeviceRefIn; output: DeviceOut };
    'printing.device.update': { input: DeviceUpdateIn; output: DeviceOut };
    'printing.job.cancel': { input: JobCancelIn; output: JobOut };
    'printing.job.claim': { input: JobClaimIn; output: JobClaimOut };
    'printing.job.complete': { input: JobCompleteIn; output: JobAckOut };
    'printing.job.create': { input: JobCreateIn; output: JobCreateOut };
    'printing.job.fail': { input: JobFailIn; output: JobAckOut };
    'printing.job.get': { input: JobRefIn; output: JobOut };
    'printing.job.list': { input: JobListIn; output: Page_JobOut_ };
    /** Sends a queued, failed or unknown print job (or a sent one with no answer) back to the queue, named by its id or the number of its document: its attempts start again, and if its printer is no longer active it goes to the printer of its function now. An unknown job may have printed: sending it again may print it twice. */
    'printing.job.retry': { input: JobRefIn; output: JobOut };
    'printing.job.summary': { input: Record<string, never>; output: JobSummaryOut };
    'printing.printer.create': { input: PrinterIn; output: PrinterOut };
    'printing.printer.get': { input: PrinterRefIn; output: PrinterOut };
    'printing.printer.list': { input: PrinterListIn; output: Page_PrinterOut_ };
    /** The network, key and address a WiFi printer's sheet says, read from its photo while the person waits: with no database open, and nothing of it kept. */
    'printing.printer.read_sheet': { input: PrinterSheetIn; output: PrinterSheetOut };
    'printing.printer.status': { input: PrinterRefIn; output: PrinterStatusOut };
    /** Prints a test page on a printer, named by its name or id: the device next to it prints the sheet with the printer's address and the time, or an A4 page on the system printer. waits_for_device tells whether it waits in the queue for a device to print it. Printers print as an image; when the image prints wrong, encoding_probe prints the lettered test instead (one line per character set, A to E) and the answer lists the lines: the line that shows «€» right gives the encoding and code_table to set the printer to text with (printing.printer.update). */
    'printing.printer.test': { input: PrinterTestIn; output: PrinterTestOut };
    /** Tests the cash drawer connected to a receipt printer, named by its name or id: the device next to it opens the drawer and prints nothing. An equipment test, not a cash movement: no amount, no open cash session, nothing in the Cash Register session. Not for the system printer, which has no drawer. waits_for_device tells whether it waits in the queue for a device to open it. */
    'printing.printer.test_drawer': { input: PrinterRefIn; output: PrinterTestOut };
    'printing.printer.update': { input: PrinterUpdateIn; output: PrinterOut };
    'printing.settings.get': { input: Record<string, never>; output: SettingsOut };
    'printing.settings.update': { input: SettingsPatchIn; output: SettingsOut };
  }
}
