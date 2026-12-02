// Types of apps/printing/schemas/claims.py for the SDK, the device that prints (base's /ws/print); what they follow,
// in ./fields.d.ts.
import type { Delivery, Encoding, GraphicCommand, JobFormat, JobKind, PaperWidth, PrintMode } from './fields';
import type { JobOut } from './jobs';

export interface JobClaimIn {
  printers: string[];
  device: string;
}

/** What the app composes the paper with; its keys reach the device as written here (only the job's are camelCased). */
export interface PrintProfileOut {
  paper_width: PaperWidth;
  print_mode: PrintMode;
  graphic_command: GraphicCommand;
  encoding: Encoding;
  code_table: number | null;
  auto_cut: boolean;
}

export interface HostJobOut {
  id: string;
  kind: JobKind;
  printer_id: string;
  target: string;
  paper_width: number;
  /** None for the system printer, which prints A4 pages through the computer's dialog. */
  profile: PrintProfileOut | null;
  document_type: string;
  document: Record<string, unknown>;
  /** What the copies after the first print: a receipt or an invoice marked `duplicate`; none with one copy. */
  copy_document: Record<string, unknown> | null;
  format: JobFormat;
  html: string;
  copies: number;
  open_drawer: boolean;
  attempts: number;
  /** When the device's time to answer runs out (90 s after it took the job): past it, the job is left unknown. */
  leased_until: string;
}

export interface JobFailIn {
  job_id: string;
  device: string;
  attempt: number;
  error: string;
  /** `not_sent` (the default) puts it back in the queue; `unknown` (part of it was written) leaves it for a person. */
  delivery?: Delivery;
}

export interface JobAckOut {
  confirmed: boolean;
  job: JobOut;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'printing.job.claim': { input: JobClaimIn; output: { job: HostJobOut | null } };
    'printing.job.complete': { input: { job_id: string; device: string; attempt: number }; output: JobAckOut };
    'printing.job.fail': { input: JobFailIn; output: JobAckOut };
  }
}
