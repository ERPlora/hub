// Types of apps/printing/schemas/claims.py for the SDK, the device that prints (base's /ws/print); what they follow,
// in ./fields.d.ts.
import type { JobFormat, JobKind } from './fields';
import type { JobOut } from './jobs';

export interface JobClaimIn {
  printers: string[];
  device: string;
}

export interface HostJobOut {
  id: string;
  kind: JobKind;
  printer_id: string;
  target: string;
  paper_width: number;
  document_type: string;
  document: Record<string, unknown>;
  /** What the copies after the first print: a receipt or an invoice marked `duplicate`; none with one copy. */
  copy_document: Record<string, unknown> | null;
  format: JobFormat;
  html: string;
  copies: number;
  open_drawer: boolean;
  attempts: number;
  /** When the device's time to answer runs out (90 s after it took the job). */
  leased_until: string;
}

export interface JobAckOut {
  confirmed: boolean;
  job: JobOut;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'printing.job.claim': { input: JobClaimIn; output: { job: HostJobOut | null } };
    'printing.job.complete': { input: { job_id: string; device: string; attempt: number }; output: JobAckOut };
    'printing.job.fail': { input: { job_id: string; device: string; attempt: number; error: string }; output: JobAckOut };
  }
}
