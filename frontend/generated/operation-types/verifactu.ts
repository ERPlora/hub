// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface AeatQueryIn {
  /** Tax ID of the issuer (Invoicing's issuer when left out). */
  issuer_nif?: string | null;
  /** Year (this one by default). */
  year?: number | null;
  /** Month, 1 to 12 (this one by default). */
  month?: number | null;
}

export interface AeatQueryOut {
  /** Records the AEAT returned. */
  count: number;
  /** Those records. */
  rows: AeatRecordOut[];
}

/** The last photo of the AEAT, the last generated first unless sorted otherwise. */
export interface AeatRecordListIn {
  /** Rows per page, 1 to 100. */
  limit?: number;
  /** Rows to skip. */
  offset?: number;
  /** Words to look for. Invoice number, fingerprint or CSV. */
  search?: string | null;
  /** Only this state at the AEAT: Correcto (registered), AceptadoConErrores (registered with errors) or Anulado (cancelled). */
  state?: 'Correcto' | 'AceptadoConErrores' | 'Anulado' | null;
  /** Invoices issued on this day (YYYY-MM-DD) or later. */
  issue_date_from?: string | null;
  /** Invoices issued on this day (YYYY-MM-DD) or earlier. */
  issue_date_to?: string | null;
  /** Column to sort by (the last generated first by default). */
  sort?: 'generated_on' | 'invoice_number' | 'issue_date' | 'fingerprint' | 'state' | 'csv' | 'queried_at' | null;
  /** asc or desc. */
  dir?: 'asc' | 'desc';
}

export interface AeatRecordOut {
  /** Id of the row. */
  id: string;
  /** Issuer's tax ID. */
  issuer_nif: string;
  /** testing or production. */
  environment: 'testing' | 'production';
  /** Invoice number. */
  invoice_number: string;
  /** Issue date (YYYY-MM-DD). */
  issue_date: string | null;
  /** Fingerprint the AEAT holds. */
  fingerprint: string;
  /** The AEAT's state of it: Correcto (registered), AceptadoConErrores (registered with errors) or Anulado (cancelled). */
  state: string;
  /** CSV, if the AEAT gave it. */
  csv: string;
  /** When it was generated, as the AEAT says: ISO 8601. */
  generated_on: string | null;
  /** When the AEAT was asked: ISO 8601, in UTC. */
  queried_at: string;
}

export interface ByInvoiceIn {
  /** Id of the invoice, in Invoicing. */
  invoice_id: string;
}

export interface ByInvoiceOut {
  /** The invoice's latest record, or none. */
  record: RecordSummaryOut | null;
}

export interface CertificateOut {
  /** An own certificate is loaded in this Hub. */
  loaded: boolean;
  /** Its holder. */
  holder: string;
  /** Its holder's tax ID. */
  holder_tax_id: string;
  /** seal, representative, personal or unknown; empty without one. */
  kind: '' | 'seal' | 'representative' | 'personal' | 'unknown';
  /** When it was uploaded: ISO 8601, in UTC. */
  uploaded_at: string | null;
  /** When it expires: ISO 8601, in UTC. */
  expires_at: string | null;
  /** Days left (negative: expired). */
  expires_in_days: number | null;
  /** It expires within the notice period and has not expired: the screen warns. */
  expires_soon: boolean;
  /** untested, accepted or rejected: what the AEAT's test environment made of it (untested without one). Going live with it needs it accepted; uploading another one leaves it untested. */
  aeat_proof: 'untested' | 'accepted' | 'rejected';
  /** Why the AEAT's test environment refused it, in the reader's language; empty unless rejected. */
  aeat_proof_detail: string;
}

/** The business's own certificate: kept sealed in the hub's database, never shown again. */
export interface CertificateUploadIn {
  /** The .p12/.pfx file of the certificate, in base64 (at most 1 MB). */
  p12_base64: string;
  /** The certificate's password. */
  password?: string;
}

export interface ChainOut {
  /** Issuer's tax ID. */
  issuer_nif: string;
  /** testing or production. */
  environment: 'testing' | 'production';
  /** Last sequence given. */
  sequence: number;
  /** Invoice of the last record (or of the anchor). */
  last_number: string;
  /** Its date. */
  last_issue_date: string | null;
  /** Its fingerprint. */
  last_fingerprint: string;
  /** When the chain was last anchored (recovery, migration). */
  anchored_at: string | null;
  /** aeat or manual. */
  anchor_source: string;
  /** When it was last validated: ISO 8601, in UTC. */
  validated_at: string | null;
  /** The last verdict: intact, broken, or not validated. */
  valid: boolean | null;
  /** Records the last validation checked. */
  total: number;
  /** Where it broke, if it did. */
  first_invalid_sequence: number | null;
}

export interface ChainStatusOut {
  /** The issuer asked for (Invoicing's by default). */
  issuer_nif: string;
  /** The environment now. */
  environment: 'testing' | 'production';
  /** That issuer's chains. */
  chains: ChainOut[];
}

/** The chain of an issuer in the current environment. */
export interface ChainValidateIn {
  /** Tax ID of the issuer (Invoicing's issuer when left out). */
  issuer_nif?: string | null;
}

export interface ChainValidationOut {
  /** Issuer's tax ID. */
  issuer_nif: string;
  /** The chain's environment. */
  environment: 'testing' | 'production';
  /** Every fingerprint recomputes and chains. */
  valid: boolean;
  /** Records checked. */
  total: number;
  /** Where it breaks; none when it is intact. */
  first_invalid_sequence: number | null;
}

export interface ComplianceSummaryOut {
  /** Records not in the AEAT yet: queued plus rejected, the Home panel's figure. */
  not_in_aeat_count: number;
  /** Records in the queue (pending or sent without answer). */
  queued_count: number;
  /** Records the AEAT rejected that no newer record corrects yet. */
  rejected_count: number;
  /** Records in the AEAT (accepted, with or without errors). */
  in_aeat_count: number;
  /** Every record but the ones a newer record corrects: each counts as its correction. */
  total: number;
  /** The environment now. */
  environment: 'testing' | 'production';
}

export interface ConfigOut {
  /** `testing`: the AEAT's test environment; `production`: the real AEAT. */
  environment: 'testing' | 'production';
  /** The route the records go by, never chosen: own while a valid own certificate is uploaded, erplora (ERPlora files for the business) without one; fixed when going live. */
  route: 'erplora' | 'own';
  /** ERPlora's route is open to this business here; if not, only the own certificate goes live. */
  erplora_route_available: boolean;
  /** ERPlora's own business, whose records ERPlora's seal presents in its own name: there is no signed authorisation to sign or wait for. */
  presents_own_records: boolean;
  /** When it went live: ISO 8601, in UTC; none in testing. */
  production_since: string | null;
  /** This server lets a business go live. */
  production_open: boolean;
  /** It can go back to testing (no production record yet). */
  can_go_back: boolean;
  /** This server has ERPlora's gateway. */
  gateway_configured: boolean;
  /** Invoicing's issuer tax ID. */
  issuer_nif: string;
  /** Invoicing's issuer legal name. */
  issuer_name: string;
  /** SistemaInformatico. */
  producer: ProducerOut;
  /** Version of the responsible declaration. */
  declaration_version: string;
  /** Where to read it. */
  declaration_url: string;
  /** The ERPlora account, where the signed authorisation is managed. */
  account_url: string;
  /** The own certificate uploaded in this Hub (never its material). */
  own_certificate: CertificateOut;
  /** The signed authorisation, as the account says. */
  representation: RepresentationOut;
  /** When the account last sent its data: ISO 8601, in UTC. */
  synced_at: string | null;
  /** The route can file in this environment. */
  route_ready: boolean;
  /** The route could carry the records to the AEAT of production: the business's own valid certificate or, without one, ERPlora's with the signed authorisation approved (what the business has to do, whatever this server lacks). */
  route_ready_for_production: boolean;
  /** What keeps records from leaving now. */
  reasons: WaitOut[];
  /** Why new sales and invoices are refused now (production without a way to the AEAT); none when they are not. */
  issue_blocker: WaitOut | null;
  /** What keeps the business from going live now (empty when it can). */
  live_blockers: WaitOut[];
}

export interface ContingencyListIn {
  /** Rows per page, 1 to 100. */
  limit?: number;
  /** Rows to skip. */
  offset?: number;
  /** Words to look for. Invoice number or the last error. */
  search?: string | null;
  /** Only testing or only production. */
  environment?: 'testing' | 'production' | null;
  /** Column to sort by (the order they go out by default). */
  sort?: 'next_attempt_at' | 'invoice_number' | 'attempts' | 'status' | 'created_at' | null;
  /** asc or desc. */
  dir?: 'asc' | 'desc';
}

/** A record of the queue to put out with the next pass. */
export interface ContingencyRetryIn {
  /** Id of the record. */
  record_id?: string | null;
  /** Number of the invoice (e.g. TICKET-2026-000012): its latest record. */
  invoice_number?: string | null;
}

export interface ContingencySummaryOut {
  /** Records in the queue. */
  queued_count: number;
  /** Records whose attempt is due now. */
  overdue_count: number;
  /** `ok`: the queue is empty; `warning`: records wait and none has failed yet; `danger`: at least one failed to go out. */
  severity: 'ok' | 'warning' | 'danger';
}

export interface DiagnosticLastOut {
  /** The last test, or none. */
  result: DiagnosticOut | null;
}

export interface DiagnosticOut {
  /** When it ran: ISO 8601, in UTC. */
  ran_at: string;
  /** The environment tested. */
  environment: 'testing' | 'production';
  /** The route tested. */
  route: 'erplora' | 'own';
  /** Invoicing's issuer is set. */
  issuer_ready: boolean;
  /** The route can file in this environment. */
  route_ready: boolean;
  /** This server has ERPlora's gateway. */
  gateway_configured: boolean;
  /** The gateway's answer: it can present now (none: not asked). */
  gateway_ready: boolean | null;
  /** What the gateway said. */
  gateway_detail: string;
  /** Everything is ready to send. */
  can_send: boolean;
  /** What is missing. */
  reasons: WaitOut[];
}

export interface EventListIn {
  /** Rows per page, 1 to 100. */
  limit?: number;
  /** Rows to skip. */
  offset?: number;
  /** Words to look for. In the type or the message, in Spanish or English. */
  search?: string | null;
  /** Only this type. */
  kind?: 'record_created' | 'deferred' | 'accepted' | 'accepted_with_errors' | 'failed' | 'queue_processed' | 'queue_retried' | 'chain_valid' | 'chain_broken' | 'aeat_queried' | 'chain_recovered' | 'connection_test' | 'config_changed' | null;
  /** Only this severity. */
  severity?: 'debug' | 'info' | 'warning' | 'error' | 'critical' | null;
  /** On this day (YYYY-MM-DD) or later. */
  date_from?: string | null;
  /** On this day (YYYY-MM-DD) or earlier. */
  date_to?: string | null;
  /** Column to sort by (the newest first by default). */
  sort?: 'created_at' | 'kind' | 'severity' | null;
  /** asc or desc. */
  dir?: 'asc' | 'desc';
}

export interface EventOut {
  /** Id of the event. */
  id: string;
  /** When it happened: ISO 8601, in UTC. */
  created_at: string;
  /** What happened. */
  kind: 'record_created' | 'deferred' | 'accepted' | 'accepted_with_errors' | 'failed' | 'queue_processed' | 'queue_retried' | 'chain_valid' | 'chain_broken' | 'aeat_queried' | 'chain_recovered' | 'connection_test' | 'config_changed';
  /** debug, info, warning, error or critical. */
  severity: 'debug' | 'info' | 'warning' | 'error' | 'critical';
  /** What happened, in the reader's language. */
  message: string;
  /** The record it is about, if any. */
  record_id: string | null;
  /** Number of that record's invoice, if any. */
  invoice_number: string;
}

export interface EventsOut {
  /** The latest events. */
  rows: EventOut[];
}

export interface EventsRecentIn {
  /** How many, 1 to 20. */
  limit?: number;
}

export interface InvoiceRefOut {
  /** Its issuer's tax ID. */
  issuer_nif: string;
  /** Its number. */
  number: string;
  /** Its issue date. */
  issue_date: string;
}

export interface IssuerIn {
  /** Tax ID of the issuer (Invoicing's issuer when left out). */
  issuer_nif?: string | null;
}

export interface Page_AeatRecordOut_ {
  /** The rows of this page. */
  rows: AeatRecordOut[];
  /** Rows that match, in every page. */
  total: number;
  /** Rows per page asked. */
  limit: number;
  /** Rows skipped. */
  offset: number;
}

export interface Page_EventOut_ {
  /** The rows of this page. */
  rows: EventOut[];
  /** Rows that match, in every page. */
  total: number;
  /** Rows per page asked. */
  limit: number;
  /** Rows skipped. */
  offset: number;
}

export interface Page_QueueRowOut_ {
  /** The rows of this page. */
  rows: QueueRowOut[];
  /** Rows that match, in every page. */
  total: number;
  /** Rows per page asked. */
  limit: number;
  /** Rows skipped. */
  offset: number;
}

export interface Page_RecordRowOut_ {
  /** The rows of this page. */
  rows: RecordRowOut[];
  /** Rows that match, in every page. */
  total: number;
  /** Rows per page asked. */
  limit: number;
  /** Rows skipped. */
  offset: number;
}

export interface ProducerOut {
  /** NombreRazon of the producer. */
  name: string;
  /** NIF of the producer. */
  nif: string;
  /** NombreSistemaInformatico. */
  system_name: string;
  /** IdSistemaInformatico. */
  system_id: string;
  /** Version of the invoicing system every record states, the same across releases of the Hub. */
  version: string;
  /** NumeroInstalacion. */
  installation: string;
  /** TipoUsoPosibleSoloVerifactu. */
  only_verifactu: string;
  /** TipoUsoPosibleMultiOT. */
  multi_ot: string;
  /** IndicadorMultiplesOT (always S: ERPlora serves several taxpayers). */
  multiple_ot: string;
}

export interface QueueRowOut {
  /** Id of the record. */
  id: string;
  /** Number of its invoice. */
  invoice_number: string;
  /** alta or anulacion. */
  record_type: 'alta' | 'anulacion';
  /** testing or production. */
  environment: 'testing' | 'production';
  /** Failed sends so far. */
  attempts: number;
  /** `pending`: waiting to go out; `sent`: sent, the AEAT's answer has not come. */
  status: 'pending' | 'sent' | 'accepted' | 'accepted_with_errors' | 'rejected';
  /** Next attempt, ISO 8601 in UTC; none while a refusal of the gateway waits for a change. */
  next_attempt_at: string | null;
  /** Why the last attempt did not go, in the reader's language. */
  last_error: string;
  /** When it was sealed: ISO 8601, in UTC. */
  created_at: string;
}

export interface ReconcileOut {
  /** True when the AEAT already held this very record (same fingerprint): it left the queue. */
  held: boolean;
  /** The record, with its status now. */
  record: RecordSummaryOut;
}

export interface RecordCancelIn {
  /** Id of the record. */
  record_id?: string | null;
  /** Number of the invoice (e.g. TICKET-2026-000012): its latest record. */
  invoice_number?: string | null;
  /** Why the invoice was issued by error. */
  reason: string;
}

/** A rejected or accepted-with-errors registration to correct with a new record. */
export interface RecordCorrectIn {
  /** Id of the record. */
  record_id?: string | null;
  /** Number of the invoice (e.g. TICKET-2026-000012): its latest record. */
  invoice_number?: string | null;
}

/** The issued invoice (also the payload of ``invoice.invoice.issued``, whose other keys are ignored). */
export interface RecordCreateIn {
  /** Id of the issued invoice, in Invoicing. */
  invoice_id?: string | null;
  /** Number of the issued invoice, instead of its id. */
  number?: string | null;
}

export interface RecordCreateOut {
  /** The record. */
  record: RecordSummaryOut;
  /** True when it existed already (nothing new was sealed). */
  already: boolean;
}

/** A record with everything: its invoice, its chain, its QR, its XML, its answer and why it waits. */
export interface RecordGetIn {
  /** Id of the record. */
  record_id?: string | null;
  /** Number of the invoice (e.g. TICKET-2026-000012): its latest record. */
  invoice_number?: string | null;
}

/** The records, the last sealed first unless sorted otherwise. */
export interface RecordListIn {
  /** Rows per page, 1 to 100. */
  limit?: number;
  /** Rows to skip. */
  offset?: number;
  /** Words to look for. Invoice number, sequence, issuer's name or tax ID. */
  search?: string | null;
  /** Only this status. `pending`: sealed, waiting in the queue to go to the AEAT; `sent`: sent, the AEAT's answer has not come; `accepted`: the AEAT registered it; `accepted_with_errors`: registered, with errors to correct; `rejected`: the AEAT refused it, to correct with a new record. */
  status?: 'pending' | 'sent' | 'accepted' | 'accepted_with_errors' | 'rejected' | null;
  /** Only alta or only anulacion. */
  record_type?: 'alta' | 'anulacion' | null;
  /** Only this invoice type. */
  invoice_type?: 'F1' | 'F2' | 'F3' | 'R1' | 'R2' | 'R3' | 'R4' | 'R5' | null;
  /** Only testing or only production. */
  environment?: 'testing' | 'production' | null;
  /** Invoices issued on this day (YYYY-MM-DD) or later. */
  issue_date_from?: string | null;
  /** Invoices issued on this day (YYYY-MM-DD) or earlier. */
  issue_date_to?: string | null;
  /** Total of at least this much, in euro cents, taxes included. */
  total_amount_from?: number | null;
  /** Total of at most this much, in euro cents, taxes included. */
  total_amount_to?: number | null;
  /** Only the registrations the AEAT rejected or accepted with errors that are not corrected yet (pending) or that a newer record already corrects (corrected). */
  correction_status?: 'pending' | 'corrected' | null;
  /** Column to sort by (the last sealed first by default). */
  sort?: 'created_at' | 'sequence' | 'invoice_number' | 'issue_date' | 'invoice_type' | 'issuer_name' | 'total_amount' | 'environment' | 'status' | null;
  /** asc or desc. */
  dir?: 'asc' | 'desc';
}

export interface RecordOut {
  /** Id of the record. */
  id: string;
  /** Its number in its chain. */
  sequence: number;
  /** alta (registration) or anulacion (cancellation). */
  record_type: 'alta' | 'anulacion';
  /** Id of its invoice. */
  invoice_id: string;
  /** Number of its invoice. */
  invoice_number: string;
  /** Issue date of its invoice (YYYY-MM-DD). */
  issue_date: string;
  /** F1 (invoice), F2 (simplified invoice or ticket), F3 (invoice replacing tickets) or R1–R5 (rectifying); empty in a cancellation. */
  invoice_type: string;
  /** Issuer's legal name. */
  issuer_name: string;
  /** Issuer's tax ID. */
  issuer_nif: string;
  /** Total in euro cents, taxes included (none in a cancellation). */
  total_amount: number | null;
  /** testing or production: the AEAT it goes to. */
  environment: 'testing' | 'production';
  /** `pending`: sealed, waiting in the queue to go to the AEAT; `sent`: sent, the AEAT's answer has not come; `accepted`: the AEAT registered it; `accepted_with_errors`: registered, with errors to correct; `rejected`: the AEAT refused it, to correct with a new record. */
  status: 'pending' | 'sent' | 'accepted' | 'accepted_with_errors' | 'rejected';
  /** Whether it is a correction (subsanación). */
  correction: boolean;
  /** A registration the AEAT rejected or accepted with errors: pending (not corrected yet) or corrected (a newer record corrects it: corrected_by_id); not_applicable for every other record. */
  correction_status: 'not_applicable' | 'pending' | 'corrected';
  /** The record that corrects this one (its subsanación); none while it is not corrected. */
  corrected_by_id: string | null;
  /** The AEAT's verification link (its QR). */
  qr_url: string;
  /** When it was sealed: ISO 8601, in UTC. */
  created_at: string;
  /** Operation date (YYYY-MM-DD) when it is not the issue date. */
  operation_date: string | null;
  /** I (by differences) or S in a rectifying invoice. */
  rectification_kind: string;
  /** Invoices it rectifies: issuer_nif, number, issue_date. */
  rectified: InvoiceRefOut[];
  /** Tickets it replaces: issuer_nif, number, issue_date. */
  substituted: InvoiceRefOut[];
  /** DescripcionOperacion. */
  description: string;
  /** Customer's name. */
  recipient_name: string;
  /** Customer's tax ID. */
  recipient_tax_id: string;
  /** Customer's country (ISO 3166-1). */
  recipient_country: string;
  /** Taxable base in euro cents, before taxes. */
  base_amount: number | null;
  /** Tax in euro cents. */
  tax_amount: number | null;
  /** RechazoPrevio: X when the AEAT holds no registration of the invoice, S when it holds one and a later correction was rejected (or an earlier cancellation), N for the usual correction; empty otherwise. */
  previous_rejection: string;
  /** The record this correction corrects. */
  corrects_id: string | null;
  /** The registration this cancellation cancels. */
  cancels_id: string | null;
  /** The previous record's fingerprint (empty: first of the chain). */
  previous_fingerprint: string;
  /** The previous record's invoice number. */
  previous_number: string;
  /** FechaHoraHusoGenRegistro, as it entered the fingerprint. */
  generated_at: string;
  /** Its SHA-256 fingerprint. */
  fingerprint: string;
  /** The QR as an SVG data URI. */
  qr_svg: string;
  /** The XML as it travels alone (empty until it can be built). */
  envelope: string;
  /** Failed sends so far. */
  attempts: number;
  /** Next send attempt, while it is in the queue: ISO 8601, in UTC. */
  next_attempt_at: string | null;
  /** When it was last sent: ISO 8601, in UTC. */
  transmitted_at: string | null;
  /** Id of the submission that carried it. */
  transmission_id: string | null;
  /** SHA-256 of that submission's envelope. */
  envelope_digest: string;
  /** Whether it went out declared as late (Incidencia = S). */
  incident: boolean;
  /** The AEAT's CSV. */
  csv: string;
  /** The AEAT's response code. */
  aeat_code: string;
  /** The AEAT's response message. */
  aeat_message: string;
  /** Why it is not in the AEAT yet (empty when it is, or rejected). */
  waiting: WaitOut[];
  /** Whether «Send now» applies. */
  can_transmit: boolean;
  /** Whether «Correct» (subsanar) applies. */
  can_correct: boolean;
  /** Whether «Cancel record» applies. */
  can_cancel: boolean;
  /** Its latest audit events. */
  events: EventOut[];
}

/** A record of the queue to ask the AEAT about. */
export interface RecordReconcileIn {
  /** Id of the record. */
  record_id?: string | null;
  /** Number of the invoice (e.g. TICKET-2026-000012): its latest record. */
  invoice_number?: string | null;
}

export interface RecordRowOut {
  /** Id of the record. */
  id: string;
  /** Its number in its chain. */
  sequence: number;
  /** alta (registration) or anulacion (cancellation). */
  record_type: 'alta' | 'anulacion';
  /** Id of its invoice. */
  invoice_id: string;
  /** Number of its invoice. */
  invoice_number: string;
  /** Issue date of its invoice (YYYY-MM-DD). */
  issue_date: string;
  /** F1 (invoice), F2 (simplified invoice or ticket), F3 (invoice replacing tickets) or R1–R5 (rectifying); empty in a cancellation. */
  invoice_type: string;
  /** Issuer's legal name. */
  issuer_name: string;
  /** Issuer's tax ID. */
  issuer_nif: string;
  /** Total in euro cents, taxes included (none in a cancellation). */
  total_amount: number | null;
  /** testing or production: the AEAT it goes to. */
  environment: 'testing' | 'production';
  /** `pending`: sealed, waiting in the queue to go to the AEAT; `sent`: sent, the AEAT's answer has not come; `accepted`: the AEAT registered it; `accepted_with_errors`: registered, with errors to correct; `rejected`: the AEAT refused it, to correct with a new record. */
  status: 'pending' | 'sent' | 'accepted' | 'accepted_with_errors' | 'rejected';
  /** Whether it is a correction (subsanación). */
  correction: boolean;
  /** A registration the AEAT rejected or accepted with errors: pending (not corrected yet) or corrected (a newer record corrects it: corrected_by_id); not_applicable for every other record. */
  correction_status: 'not_applicable' | 'pending' | 'corrected';
  /** The record that corrects this one (its subsanación); none while it is not corrected. */
  corrected_by_id: string | null;
  /** The AEAT's verification link (its QR). */
  qr_url: string;
  /** When it was sealed: ISO 8601, in UTC. */
  created_at: string;
}

export interface RecordSummaryOut {
  /** Id of the record. */
  id: string;
  /** Id of its invoice. */
  invoice_id: string;
  /** Number of its invoice. */
  invoice_number: string;
  /** alta (registration) or anulacion (cancellation). */
  record_type: 'alta' | 'anulacion';
  /** F1…R5; empty in a cancellation. */
  invoice_type: string;
  /** Its number in its chain. */
  sequence: number;
  /** testing or production. */
  environment: 'testing' | 'production';
  /** `pending`: sealed, waiting in the queue to go to the AEAT; `sent`: sent, the AEAT's answer has not come; `accepted`: the AEAT registered it; `accepted_with_errors`: registered, with errors to correct; `rejected`: the AEAT refused it, to correct with a new record. */
  status: 'pending' | 'sent' | 'accepted' | 'accepted_with_errors' | 'rejected';
  /** Its fingerprint. */
  fingerprint: string;
  /** The AEAT's verification link. */
  qr_url: string;
  /** The QR as an SVG data URI. */
  qr_svg: string;
  /** The AEAT's CSV, once accepted; empty before. */
  csv: string;
}

/** A record to send now, with the earlier ones of its chain. */
export interface RecordTransmitIn {
  /** Id of the record. */
  record_id?: string | null;
  /** Number of the invoice (e.g. TICKET-2026-000012): its latest record. */
  invoice_number?: string | null;
}

export interface RecordsByStatusOut {
  /** One row per status. */
  rows: StatusCountOut[];
}

/** Anchor the chain on the last record the AEAT holds this month. */
export interface RecoverFromAeatIn {
  /** Tax ID of the issuer (Invoicing's issuer when left out). */
  issuer_nif?: string | null;
}

export interface RecoverManualIn {
  /** Tax ID of the issuer (Invoicing's issuer when left out). */
  issuer_nif?: string | null;
  /** The last fingerprint of the previous application, 64 hexadecimal characters. */
  fingerprint: string;
  /** Its invoice number. */
  invoice_number: string;
  /** Its invoice's issue date (YYYY-MM-DD). */
  issue_date: string;
}

export interface RecoveryOut {
  /** Issuer's tax ID. */
  issuer_nif: string;
  /** The chain's environment. */
  environment: 'testing' | 'production';
  /** The chain's last sequence (the next record takes the following one). */
  sequence: number;
  /** The invoice the chain continues after. */
  invoice_number: string;
  /** The fingerprint the next record chains to. */
  fingerprint: string;
  /** Records the AEAT returned (0 for a manual anchor). */
  found: number;
}

export interface RepresentationModelOut {
  /** The file's name. */
  filename: string;
  /** The file's type: application/pdf. */
  content_type: string;
  /** The official model (Anexo I of Convenio 17) with Invoicing's issuer written in, a PDF in base64. */
  content_base64: string;
}

export interface RepresentationOut {
  /** `none`: not signed; `submitted`: under review at ERPlora; `approved`: approved, ERPlora files for the business; `returned`: sent back with the reviewer's note, to correct and send again; `revoked`: no longer in force, to send again. */
  status: 'none' | 'submitted' | 'approved' | 'returned' | 'revoked';
  /** When it last changed: ISO 8601, in UTC. */
  updated_at: string | null;
  /** The reviewer's note. */
  reason: string;
  /** ERPlora's account has linked this business: the authorisation can be sent from here. */
  linked: boolean;
  /** Invoicing's issuer is a company: who signs for it and the proof of representation are asked. */
  company: boolean;
  /** The last authorisation sent from this Hub. */
  submission: RepresentationSubmissionOut | null;
  /** Its steps, newest first. */
  history: RepresentationStepOut[];
}

export interface RepresentationStepOut {
  /** `none`: not signed; `submitted`: under review at ERPlora; `approved`: approved, ERPlora files for the business; `returned`: sent back with the reviewer's note, to correct and send again; `revoked`: no longer in force, to send again. */
  status: 'none' | 'submitted' | 'approved' | 'returned' | 'revoked';
  /** When it happened: ISO 8601, in UTC. */
  at: string;
  /** The authorisation's number, when sent from here. */
  version: number | null;
  /** The reviewer's note. */
  reason: string;
}

/** The last authorisation sent from this Hub: what was sent, never its content. */
export interface RepresentationSubmissionOut {
  /** Its number at ERPlora. */
  version: number;
  /** When ERPlora received it. */
  submitted_at: string | null;
  /** The signer's identity document: dni or nie. */
  document_type: 'dni' | 'nie';
  /** The documents sent: signed_model, id_copy, signature_sample, representation_proof. */
  documents: ('signed_model' | 'id_copy' | 'signature_sample' | 'representation_proof')[];
}

/** The signed representation authorisation (Anexo I of Convenio 17) and its documents, each a PDF in base64 of 5 MB at most. Who owes the tax is Invoicing's issuer; a self-employed business signs itself. */
export interface RepresentationSubmitIn {
  /** Tax ID (DNI or NIE) of whoever signs; for a self-employed business, left empty: its own. */
  signer_tax_id?: string;
  /** Full name of whoever signs; for a self-employed business, left empty: its own. */
  signer_name?: string;
  /** The signer's identity document: dni or nie. */
  signer_document_type: 'dni' | 'nie';
  /** The official model, signed by hand and scanned or with AutoFirma: a PDF in base64. */
  signed_model_base64: string;
  /** Copy of the signer's identity document: a PDF in base64. */
  id_copy_base64: string;
  /** A sheet with the signer's handwritten signature, required with a NIE: a PDF in base64. */
  signature_sample_base64?: string;
  /** The document that names who may sign for a company, required for one: a PDF in base64. */
  representation_proof_base64?: string;
}

export interface StatusCountOut {
  /** A status. `pending`: sealed, waiting in the queue to go to the AEAT; `sent`: sent, the AEAT's answer has not come; `accepted`: the AEAT registered it; `accepted_with_errors`: registered, with errors to correct; `rejected`: the AEAT refused it, to correct with a new record. */
  status: 'pending' | 'sent' | 'accepted' | 'accepted_with_errors' | 'rejected';
  /** Its name in the reader's language. */
  label: string;
  /** Records in it. */
  total: number;
}

export interface TestInvoiceOut {
  /** Id of the test invoice, in Invoicing. */
  invoice_id: string;
  /** Its number. */
  number: string;
  /** Its record. */
  record: RecordSummaryOut;
}

export interface TransmitOut {
  /** Chains that were sent. */
  chains: number;
  /** Records sent. */
  sent: number;
  /** Records the AEAT accepted. */
  accepted: number;
  /** Records the AEAT accepted with errors. */
  accepted_with_errors: number;
  /** Records the AEAT rejected. */
  rejected: number;
  /** Records still waiting. */
  waiting: number;
  /** Why nothing could be sent, as a code (empty when it could). */
  reason: string;
  /** That reason in the reader's language. */
  message: string;
}

export interface WaitOut {
  /** Why it waits, as a code. */
  code: string;
  /** Why it waits, in the reader's language. */
  message: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** Asks the AEAT, through ERPlora's gateway, which records of an issuer it holds in a month: Invoicing's issuer and this month by default. The answer replaces the last photo, which verifactu.aeat_record.list reads. It does not touch the chain. */
    'verifactu.aeat.query': { input: AeatQueryIn; output: AeatQueryOut };
    /** Lists the last photo of what the AEAT holds, taken by the last query to it, the newest generated first, searched by invoice number, fingerprint or CSV. Filtered by the state at the AEAT (Correcto, AceptadoConErrores, Anulado) and issue date, a page at a time; verifactu.aeat.query takes a new photo. */
    'verifactu.aeat_record.list': { input: AeatRecordListIn; output: Page_AeatRecordOut_ };
    /** Removes the business's own certificate from this Hub. In testing, records then go out with ERPlora's seal; live on the «own» route, they wait in the queue until another certificate is uploaded. */
    'verifactu.certificate.remove': { input: Record<string, never>; output: ConfigOut };
    /** Uploads the business's own certificate (.p12/.pfx in base64, with its password) to file its VeriFactu records with it, by the «own» route. It must belong to Invoicing's issuer, allow client authentication and be in force. It replaces the one uploaded before and is kept encrypted, never shown again. */
    'verifactu.certificate.upload': { input: CertificateUploadIn; output: ConfigOut };
    /** After restoring a backup, anchors the VeriFactu chain of an issuer on the last record the AEAT holds this month, asked through ERPlora's gateway. Invoicing's issuer by default; only with no records pending. */
    'verifactu.chain.recover_from_aeat': { input: RecoverFromAeatIn; output: RecoveryOut };
    /** Continues the VeriFactu chain of another application after a migration: the next record chains to that application's last invoice. That invoice is given by its fingerprint, number and issue date; it is not in Invoicing. It works on the chain of the current environment, testing or production, and leaves the other alone; the records already sealed here stay as they are. It is refused while records of the chain wait to go out. */
    'verifactu.chain.recover_manual': { input: RecoverManualIn; output: RecoveryOut };
    /** Reads the VeriFactu chains of an issuer, one per environment: last sequence, last fingerprint, anchors and the last validation's verdict. Invoicing's issuer by default. It validates nothing: verifactu.chain.validate does. */
    'verifactu.chain.status': { input: IssuerIn; output: ChainStatusOut };
    /** Verifies the VeriFactu chain of an issuer in the current environment: each record's SHA-256 fingerprint is recomputed and must carry the previous one's. Invoicing's issuer by default. The verdict is kept on the chain; it repairs nothing and does not re-audit amounts. */
    'verifactu.chain.validate': { input: ChainValidateIn; output: ChainValidationOut };
    /** Goes back to the AEAT's test environment, only while no VeriFactu record was sealed in production; already in testing, it changes nothing. It answers with the configuration, as verifactu.config.get does. ERPlora's own business is refused: it follows its server's environment. */
    'verifactu.config.back_to_testing': { input: Record<string, never>; output: ConfigOut };
    /** Reads VeriFactu's configuration: the environment (testing or production), the route the records go by, the own certificate and the signed authorisation's state. Also the software producer's details and the responsible declaration, which ERPlora signs as the producer, what keeps records from leaving now, why new sales and invoices would be refused, and what keeps the business from going live. The certificate's material is never given. */
    'verifactu.config.get': { input: Record<string, never>; output: ConfigOut };
    /** Goes live: from then on every VeriFactu record goes to the real AEAT, and once a production record is sealed there is no going back to testing. It needs the server opened for it by ERPlora, a business that is not a demo, Invoicing's issuer, a route ready for production (the own valid certificate, or ERPlora's approved signed authorisation) and an active ERPlora account. verifactu.config.back_to_testing goes back while nothing is sealed in production. */
    'verifactu.config.go_live': { input: Record<string, never>; output: ConfigOut };
    /** Lists the queue: the VeriFactu records still to go to the AEAT (pending, or sent without an answer), in the order they go out. Each with its attempts, next attempt and last error; searched by invoice number or last error, filtered by environment, a page at a time. The rejected are never in it: verifactu.stats.compliance_summary counts them. */
    'verifactu.contingency.list': { input: ContingencyListIn; output: Page_QueueRowOut_ };
    /** Processes the VeriFactu queue now: every chain whose turn has come goes to the AEAT in order, declared as late when it failed before. It is what the scheduled task does, at most every minute, while the queue has something to send. The answer counts what was sent, accepted, rejected and left waiting, or says why nothing could go. */
    'verifactu.contingency.process': { input: Record<string, never>; output: TransmitOut };
    /** Puts a record of the VeriFactu queue, by its id or its invoice's number, out with the next pass, with the earlier ones of its chain; its attempts are kept. It sends nothing now: verifactu.record.transmit sends at once. */
    'verifactu.contingency.retry': { input: ContingencyRetryIn; output: RecordSummaryOut };
    /** Reads the result of the last VeriFactu connection test, or none if it never ran. verifactu.diagnostic.run runs a new one. */
    'verifactu.diagnostic.last': { input: Record<string, never>; output: DiagnosticLastOut };
    /** Tests whether this business can send VeriFactu records now, presenting nothing to the AEAT: the issuer, the producer's details, the route and the gateway. With ERPlora's gateway, its own answer too. The result is kept as an audit event, which verifactu.diagnostic.last reads. */
    'verifactu.diagnostic.run': { input: Record<string, never>; output: DiagnosticOut };
    /** Lists VeriFactu's audit events, newest first, each message in the reader's language, searched by the words shown in Spanish or English. Filtered by type, severity and day, a page at a time; verifactu.stats.events_recent gives only the latest few. */
    'verifactu.event.list': { input: EventListIn; output: Page_EventOut_ };
    /** Reads the latest VeriFactu record of an invoice, by the invoice's id: its QR link and image, its CSV and its status, for the ticket or the invoice to print. None when the invoice has no record yet. */
    'verifactu.record.by_invoice': { input: ByInvoiceIn; output: ByInvoiceOut };
    /** Cancels the registration of an invoice issued by error, by the record's id or the invoice's number: a chained cancellation record is sealed and sent. It is a RegistroAnulacion, and its reason is required. A refund or a correction is never this but a rectifying invoice in Invoicing; the invoice itself stays in Invoicing. */
    'verifactu.record.cancel': { input: RecordCancelIn; output: RecordCreateOut };
    /** Corrects (subsanación) a registration the AEAT rejected or accepted with errors, by its id or its invoice's number, with a new record of the same invoice. The invoice is read again, the new record is marked as a correction and enters the queue; the old one is kept as it is. A wrong invoice is not corrected here: it is rectified in Invoicing. */
    'verifactu.record.correct': { input: RecordCorrectIn; output: RecordCreateOut };
    /** Seals the VeriFactu registration record of an issued invoice, by its id or its number: chained by its fingerprint and with its QR. It then waits in the queue to go to the AEAT. It also happens by itself when an invoice is issued; asking again answers the same record. In production it is refused while the business has no way to the AEAT, so the sale or invoice is not issued. */
    'verifactu.record.create': { input: RecordCreateIn; output: RecordCreateOut };
    /** Reads one VeriFactu record in full, by its id or by its invoice's number: its invoice's figures, its chain, its QR, its XML and the AEAT's answer. Also its attempts, why it is not in the AEAT yet, whether it can be sent now, corrected or cancelled, and its latest audit events. An invoice's number names its latest record. */
    'verifactu.record.get': { input: RecordGetIn; output: RecordOut };
    /** Lists the VeriFactu billing records, the last sealed first, searched by invoice number, sequence, issuer's name or tax ID. Filters by status, record type, invoice type, environment, issue date, total in cents and whether a registration the AEAT rejected or accepted with errors is still to correct (correction_status pending) or already corrected. A page at a time; one record in full is verifactu.record.get. */
    'verifactu.record.list': { input: RecordListIn; output: Page_RecordRowOut_ };
    /** Asks the AEAT, through ERPlora's gateway, whether it already holds a record of the queue, by its id or its invoice's number. Typically one sent without an answer. Only when the AEAT holds that very record (same fingerprint) does the record leave the queue as registered; otherwise nothing changes and it is sent again. Nothing the AEAT does not hold ever leaves the queue. */
    'verifactu.record.reconcile': { input: RecordReconcileIn; output: ReconcileOut };
    /** Sends a VeriFactu record to the AEAT now, by its id or its invoice's number, with the earlier pending ones of its chain, through ERPlora's gateway. It respects the AEAT's waiting time and never takes a record as accepted without the AEAT's answer; without the gateway it stays in the queue. */
    'verifactu.record.transmit': { input: RecordTransmitIn; output: TransmitOut };
    /** Gives the official model of the representation authorisation (Anexo I of the AEAT's Convenio 17) as a PDF, with Invoicing's issuer already written in. The business signs it, by hand or with AutoFirma, and sends it with verifactu.representation.submit. It is refused on a server where ERPlora does not file on behalf of businesses (verifactu.config.get says so in erplora_route_available). */
    'verifactu.representation.model': { input: Record<string, never>; output: RepresentationModelOut };
    /** Sends the signed representation authorisation (Anexo I of the AEAT's Convenio 17) for ERPlora to file the business's VeriFactu records on its behalf. It takes the signed model and a copy of the signer's identity document, plus a signature sample with a NIE and the proof of representation for a company, each a PDF of 5 MB at most. A person at ERPlora reviews it; until then it is under review. This Hub keeps none of the documents. */
    'verifactu.representation.submit': { input: RepresentationSubmitIn; output: ConfigOut };
    /** Counts the VeriFactu records of invoices not in the AEAT yet, the Home panel's figure, with its two parts: those in the queue and those the AEAT rejected. Also how many are in the AEAT and in total, to tell whether every invoice reached the AEAT. A record that a newer one corrects counts as its correction. */
    'verifactu.stats.compliance_summary': { input: Record<string, never>; output: ComplianceSummaryOut };
    /** Sums up the VeriFactu queue: how many records are waiting, how many are due now, and whether it is failing (ok, warning or danger). The rejected are never in it: how many invoices are not in the AEAT yet is verifactu.stats.compliance_summary. */
    'verifactu.stats.contingency_summary': { input: Record<string, never>; output: ContingencySummaryOut };
    /** Gives the latest VeriFactu audit events, newest first, up to 20 (10 by default), each message in the reader's language. To search and filter them a page at a time there is verifactu.event.list. */
    'verifactu.stats.events_recent': { input: EventsRecentIn; output: EventsOut };
    /** Counts the VeriFactu records in each status, one row per status with its name in the reader's language. Every record counts, also one that a newer record corrects; verifactu.stats.compliance_summary counts each as its correction. */
    'verifactu.stats.records_by_status': { input: Record<string, never>; output: RecordsByStatusOut };
    /** Creates the VeriFactu test invoice, only in the test environment: a real ticket (F2) of one line «Prueba VeriFactu», 1.00 € plus 21 % VAT, and its record. Invoicing issues it in its TICKET series, and its record goes to the AEAT's test environment as any other. */
    'verifactu.test_invoice.create': { input: Record<string, never>; output: TestInvoiceOut };
  }
}
