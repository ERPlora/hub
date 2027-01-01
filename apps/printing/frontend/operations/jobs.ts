// Types of apps/printing/schemas/jobs.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { SignedOut } from '../signed-out';
import type { DocumentType, EmptyIn, Encoding, JobFormat, JobKind, JobStatus, PageIn, SortDir, Usage } from './fields';

export interface JobCreateIn {
  job_key?: string;
  document_type: DocumentType;
  document?: Record<string, unknown>;
  format?: JobFormat;
  html?: string;
  usage?: Usage;
  printer?: string;
  copies?: number;
  automatic?: boolean;
  /** With `automatic`: false keeps the drawer shut whatever the settings (a checkout with no cash). */
  open_drawer?: boolean;
  /** ISO 4217, for the amounts' decimals; the business's without it. */
  currency?: string;
  source_app?: string;
  source_ref?: string;
}

export interface JobOut {
  id: string;
  job_key: string;
  kind: JobKind;
  document_type: string;
  reference: string;
  /** How the queue titles it: its document and its number. */
  label: string;
  format: JobFormat;
  usage: Usage;
  printer_id: string | null;
  printer_name: string | null;
  copies: number;
  open_drawer: boolean;
  status: JobStatus;
  attempts: number;
  /** Sent: the device must answer before this moment. */
  leased_until: string | null;
  stale: boolean;
  retryable: boolean;
  cancellable: boolean;
  device: string;
  last_error: string;
  source_app: string;
  created_at: string;
  created_by: string;
  sent_at: string | null;
  printed_at: string | null;
  failed_at: string | null;
  retried_at: string | null;
  retried_by: string;
  cancelled_at: string | null;
  cancelled_by: string;
  cancel_reason: string;
  /** Why it is where it is, in words, as of when it was read. */
  detail: string;
}

/** One job as the queue shows it, with its title. */
export interface JobDetailOut extends JobOut {
  /** How the queue titles it, in the reader's language: «Receipt T-000123», or «Open the drawer» with no number. */
  label: string;
}

export interface JobCreateOut {
  job: JobOut | null;
  duplicate: boolean;
  skipped: 'print_on_sale_off' | null;
}

export interface JobListIn extends PageIn {
  search?: string;
  status?: JobStatus;
  usage?: Usage;
  printer_id?: string;
  sort?: 'created_at' | 'status' | 'usage' | 'attempts';
  dir?: SortDir;
}

export interface JobRefIn {
  job_id?: string;
  reference?: string;
}

export interface JobCancelIn extends JobRefIn {
  reason?: string;
}

export interface UsageSummary extends SignedOut {
  usage: Usage;
  printers: number;
  default_printer: string | null;
  /** Where its next job goes from this device: a receipt, to its own receipt printer; else the chosen one, else the first active one. */
  prints_on: string | null;
  pending: number;
  oldest_pending_at: string | null;
  sent: number;
  failed: number;
  /** Its jobs nobody knows whether they came out: they wait for a person to retry or cancel them. */
  unknown: number;
  /** Its jobs waiting that no device set up here can print. */
  unattended: number;
  /** Its jobs that have waited a minute or more with no device on (seen in the last 90 s) to print them: the bell's. */
  stalled: number;
  /** Its jobs that have waited a minute or more on a printer that does not answer, its device on: the bell's too. */
  printer_silent: number;
  /** Why that printer does not answer, in the reader's words, while `printer_silent` counts some; null otherwise. */
  printer_error: string | null;
}

export interface JobSummaryOut {
  usages: UsageSummary[];
  pending: number;
  sent: number;
  failed: number;
  unknown: number;
}

/** A line of the lettered test: its letter on the paper, and the character set and table it is printed with. */
export interface EncodingCandidate {
  label: string;
  encoding: Encoding;
  code_table: number | null;
}

/** A test page or a drawer test queued for its printer, and whether no device that is on prints it now. */
export interface PrinterTestOut extends JobOut {
  waits_for_device: boolean;
  /** The lettered test's lines, in order; the one picked goes to `printing.printer.update` with `print_mode: 'text'`. */
  encoding_probe: EncodingCandidate[] | null;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'printing.job.list': { input: JobListIn; output: Page<JobOut> };
    'printing.job.summary': { input: EmptyIn; output: JobSummaryOut };
    'printing.job.get': { input: JobRefIn; output: JobDetailOut };
    'printing.job.create': { input: JobCreateIn; output: JobCreateOut };
    'printing.job.retry': { input: JobRefIn; output: JobOut };
    'printing.job.cancel': { input: JobCancelIn; output: JobOut };
  }
}
