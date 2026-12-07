// Types of apps/verifactu/schemas/records.py for the SDK; what they follow, in ./fields.
import type { Page } from '../../../../frontend/sdk-types';
import type { Environment, InvoiceType, PageIn, RecordRefIn, RecordStatus, RecordType, SortDir, WaitOut } from './fields';
import type { EventOut } from './events';

/** Where a registration the AEAT rejected or accepted with errors stands (VERIFACTU-F24): not corrected yet
 *  (`pending`) or corrected by a newer record (`corrected`); any other record has nothing to correct. */
export type CorrectionStatus = 'not_applicable' | 'pending' | 'corrected';

export interface RecordRowOut {
  id: string;
  sequence: number;
  record_type: RecordType;
  invoice_id: string;
  invoice_number: string;
  issue_date: string;
  invoice_type: string;
  issuer_name: string;
  issuer_nif: string;
  total_amount: number | null;
  environment: Environment;
  status: RecordStatus;
  correction: boolean;
  correction_status: CorrectionStatus;
  /** The record that corrects this one; null while it is not corrected. */
  corrected_by_id: string | null;
  qr_url: string;
  created_at: string;
}

export interface InvoiceRefOut {
  issuer_nif: string;
  number: string;
  issue_date: string;
}

export interface RecordOut extends RecordRowOut {
  operation_date: string | null;
  rectification_kind: string;
  rectified: InvoiceRefOut[];
  substituted: InvoiceRefOut[];
  description: string;
  recipient_name: string;
  recipient_tax_id: string;
  recipient_country: string;
  base_amount: number | null;
  tax_amount: number | null;
  previous_rejection: string;
  corrects_id: string | null;
  cancels_id: string | null;
  previous_fingerprint: string;
  previous_number: string;
  generated_at: string;
  fingerprint: string;
  qr_svg: string;
  envelope: string;
  attempts: number;
  next_attempt_at: string | null;
  transmitted_at: string | null;
  transmission_id: string | null;
  envelope_digest: string;
  incident: boolean;
  csv: string;
  aeat_code: string;
  aeat_message: string;
  waiting: WaitOut[];
  can_transmit: boolean;
  can_correct: boolean;
  can_cancel: boolean;
  events: EventOut[];
}

export interface RecordSummaryOut {
  id: string;
  invoice_id: string;
  invoice_number: string;
  record_type: RecordType;
  invoice_type: string;
  sequence: number;
  environment: Environment;
  status: RecordStatus;
  fingerprint: string;
  qr_url: string;
  qr_svg: string;
  csv: string;
}

export interface RecordCreateOut {
  record: RecordSummaryOut;
  already: boolean;
}

export interface ReconcileOut {
  held: boolean;
  record: RecordSummaryOut;
}

export interface TransmitOut {
  chains: number;
  sent: number;
  accepted: number;
  accepted_with_errors: number;
  rejected: number;
  waiting: number;
  reason: string;
  message: string;
}

export interface RecordListIn extends PageIn {
  search?: string;
  status?: RecordStatus;
  record_type?: RecordType;
  invoice_type?: InvoiceType;
  environment?: Environment;
  issue_date_from?: string;
  issue_date_to?: string;
  total_amount_from?: number;
  total_amount_to?: number;
  /** Only the rejections (and accepted with errors) still to correct, or only the corrected ones. */
  correction_status?: 'pending' | 'corrected';
  sort?: 'created_at' | 'sequence' | 'invoice_number' | 'issue_date' | 'invoice_type' | 'issuer_name' | 'total_amount' | 'environment' | 'status';
  dir?: SortDir;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'verifactu.record.list': { input: RecordListIn; output: Page<RecordRowOut> };
    'verifactu.record.get': { input: RecordRefIn; output: RecordOut };
    'verifactu.record.by_invoice': { input: { invoice_id: string }; output: { record: RecordSummaryOut | null } };
    'verifactu.record.create': { input: { invoice_id?: string; number?: string }; output: RecordCreateOut };
    'verifactu.record.correct': { input: RecordRefIn; output: RecordCreateOut };
    'verifactu.record.cancel': { input: RecordRefIn & { reason: string }; output: RecordCreateOut };
    'verifactu.record.transmit': { input: RecordRefIn; output: TransmitOut };
    'verifactu.record.reconcile': { input: RecordRefIn; output: ReconcileOut };
  }
}
