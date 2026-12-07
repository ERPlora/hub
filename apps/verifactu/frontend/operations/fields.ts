// Types of the verifactu app's operations for the SDK (`useLive`, `useCommand`), one module per module of
// apps/verifactu/schemas/; this one, of fields.py, holds what the others follow. Written by hand, as the other apps'
// are: nothing generates them from `/api/openapi.json`. Keep each in step with its schemas/ module and with
// `frontend/generated/operations.json`. One input per operation (ninja's parity): no path parameters, a record's
// id or its invoice's number travels in the input. Money is whole cents with a sign; dates are ISO `YYYY-MM-DD`;
// moments ISO 8601.

export type SortDir = 'asc' | 'desc';
export type RecordStatus = 'pending' | 'sent' | 'accepted' | 'accepted_with_errors' | 'rejected';
export type RecordType = 'alta' | 'anulacion';
export type Environment = 'testing' | 'production';
export type Route = 'erplora' | 'own';
export type CertificateKind = 'seal' | 'representative' | 'personal' | 'unknown';
export type InvoiceType = 'F1' | 'F2' | 'F3' | 'R1' | 'R2' | 'R3' | 'R4' | 'R5';
export type EventKind =
  | 'record_created' | 'deferred' | 'accepted' | 'accepted_with_errors' | 'failed' | 'queue_processed'
  | 'queue_retried' | 'chain_valid' | 'chain_broken' | 'aeat_queried' | 'chain_recovered' | 'connection_test'
  | 'config_changed';
export type Severity = 'debug' | 'info' | 'warning' | 'error' | 'critical';
export type Representation = 'none' | 'submitted' | 'approved' | 'returned' | 'revoked';

export interface PageIn {
  limit?: number;
  offset?: number;
}

/** A record by its id or by its invoice's number. */
export interface RecordRefIn {
  record_id?: string;
  invoice_number?: string;
}

export type NoInput = Record<string, never>;

export interface WaitOut {
  code: string;
  message: string;
}

export interface IssuerIn {
  issuer_nif?: string;
}
