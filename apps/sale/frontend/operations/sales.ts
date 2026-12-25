// Types of apps/sale/schemas/sales.py for the SDK; what they follow, in ./fields.ts.
import type { ServerFile } from '../../../../base/frontend/lib/server-file';
import type { MailRecipient } from '../../../../base/frontend/operations/people';
import type { Page } from '../../../../frontend/sdk-types';
import type { BreakdownOut, CompleteIn, FiscalStatus } from './checkout';
import type { DocumentType, MethodType, PageIn, SaleStatus, SortDir } from './fields';

export interface SaleLineOut {
  id: string;
  position: number;
  order_line_id: string | null;
  product_id: string | null;
  department_id: string | null;
  name: string;
  sku: string;
  is_service: boolean;
  unit: string;
  quantity: string;
  unit_price: number;
  price_quantity: string;
  pricing_unit: string;
  discount_percent: string;
  is_gift: boolean;
  gift_reason: string;
  notes: string;
  staff_id: string | null;
  service_id: string | null;
  /** A voucher session paid it (at 0). */
  paid_by_voucher: boolean;
  voucher_name: string;
  tax_category_key: string;
  tax_rate: string;
  tax_country_code: string;
  tax_region_code: string;
  tax_rule_id: string | null;
  net_amount: number;
  tax_amount: number;
  line_total: number;
  returned_quantity: string;
  /** The options charged inside the line (the receipt prints them under it). */
  modifiers: string[];
  /** The dish line an option of another tax category hangs from. */
  parent_line_id: string | null;
  /** SALE-F12: the menu this line charges, or a dish of; its name heads its dishes on the receipt. */
  combo_id: string | null;
  combo_name: string;
  components: SaleDishOut[];
}

export interface SaleDishOut {
  product_id: string;
  product_name: string;
  /** How many in one menu. */
  quantity: number;
}

export interface SalePaymentOut {
  id: string;
  position: number;
  method_id: string;
  method_name: string;
  method_type: MethodType;
  amount: number;
  tendered: number;
  change: number;
  reference: string;
}

/** The business as the papers of the till name it: the issuer in Invoicing, with what the receipt header adds. */
export interface LetterheadOut {
  sale_id: string | null;
  name: string;
  /** Empty without an issuer. */
  tax_id: string;
  /** Under the name: the address, then the receipt header's lines. */
  lines: string[];
}

export interface SaleOut {
  id: string;
  number: string;
  business_day: string;
  status: SaleStatus;
  document_type: DocumentType;
  order_id: string | null;
  customer_id: string | null;
  customer_name: string;
  /** The recipient's tax ID and address, on a full invoice; empty on a ticket. */
  customer_tax_id: string;
  customer_address: string;
  staff_id: string | null;
  appointment_id: string | null;
  tax_included: boolean;
  /** The currency it was charged in (the business's then), never rewritten; its decimals as the server counts them. */
  currency: string;
  currency_decimals: number;
  subtotal: number;
  tax_total: number;
  discount_percent: string;
  discount_amount: number;
  gift_total: number | null;
  total: number;
  tendered_total: number;
  change_total: number;
  refunded_total: number;
  refundable_total: number;
  /** Lines paid with a voucher whose session has not come back yet. */
  sessions_to_return: number;
  payment_method_name: string;
  breakdown: BreakdownOut[];
  notes: string;
  voided_at: string | null;
  voided_by: string;
  void_reason: string;
  created_at: string;
  created_by: string;
  lines: SaleLineOut[];
  payments: SalePaymentOut[];
  /** Its ticket (F2) or invoice (F1), issued by Invoicing in the same charge. */
  invoice_status: FiscalStatus;
  invoice_id: string | null;
  /** TICKET-2026-000001, FACT-2026-000001; empty while it has none. The paper prints it. */
  invoice_number: string;
  invoice_type: string;
  /** The rectifying invoice of its void (R5). */
  void_invoice_status: FiscalStatus;
  void_invoice_number: string;
  /** A fiscal document of it waits (its own, its void's or a refund's): «Issue now» issues it. */
  documents_pending: boolean;
  /** True: this attempt had already been charged; nothing new was recorded. */
  already: boolean;
  /** The charge only: whether its receipt (or the drawer's order) went to the printing queue; null elsewhere. */
  printed?: PaperOut | null;
}

/** Which sale: its id or its number. */
export interface SaleRefIn {
  sale_id?: string;
  sale?: string;
}

/** Print a sale's paper on the receipt printer; a copy («DUPLICATE») unless told. */
export interface SalePrintIn extends SaleRefIn {
  duplicate?: boolean;
}

/** A paper asked of Printing: queued for its printer, or not (the device prints the screen's paper). */
export interface PaperOut {
  queued: boolean;
  job_id: string | null;
  printer: string | null;
  /** Queued, but no device that prints that printer is on now: it waits in the queue. */
  waits_for_device: boolean;
}

export interface SaleByKeyIn {
  idempotency_key: string;
}

export interface SaleByKeyOut {
  found: boolean;
  sale: SaleOut | null;
}

export interface SaleMethodListIn extends PageIn {
  search?: string;
}

export interface SaleMethodRow {
  name: string;
  display_name: string;
}

export interface SaleListIn extends PageIn {
  search?: string;
  status?: SaleStatus;
  payment_method_name?: string;
  customer_name?: string;
  customer_id?: string;
  staff_id?: string;
  number?: string;
  date_from?: string;
  date_to?: string;
  total_min?: number;
  total_max?: number;
  sort?: 'created_at' | 'number' | 'total' | 'customer_name' | 'status' | 'payment_method_name';
  dir?: SortDir;
}

export interface SaleRow {
  id: string;
  number: string;
  business_day: string;
  created_at: string;
  status: SaleStatus;
  document_type: DocumentType;
  customer_id: string | null;
  customer_name: string;
  payment_method_name: string;
  staff_id: string | null;
  currency: string;
  currency_decimals: number;
  total: number;
  tax_total: number;
  refunded_total: number;
  refundable_total: number;
  /** What it counts as sold, as the sales figures count it: its total minus what was refunded; 0 when voided. */
  revenue: number;
  /** Lines paid with a voucher whose session has not come back yet. */
  sessions_to_return: number;
  /** It has a refund, also one of no money (a voucher's session): refunded, never voided. */
  has_refunds: boolean;
  /** Its fiscal document (issued, pending, unavailable, none; empty before Sales asked for one). */
  invoice_status: FiscalStatus;
  /** A fiscal document of it waits (its own, its void's or a refund's): «Issue now» issues it. */
  documents_pending: boolean;
}

export interface VoidIn extends SaleRefIn {
  reason: string;
}

export type ReceiptEmailStatus = 'queued' | 'sending' | 'sent' | 'failed';

export interface SendReceiptEmailIn {
  sale_id: string;
  to: string;
  /** The paper the window shows: the till's first one after charging is the original. */
  duplicate: boolean;
  /** One per email, the same on a retry: asking again with it never sends twice. */
  attempt_key: string;
  /** An address of the business’s own it leaves from; without it, ERPlora’s. */
  send_from?: string;
}

export interface ReceiptEmailOut {
  id: string;
  /** Null for whoever may not see the customers' contact details. */
  to: string | null;
  status: ReceiptEmailStatus;
  requested_at: string;
  sent_at: string | null;
  /** Why it was not sent, in the reader's language; empty otherwise. */
  reason: string;
}

export interface ReceiptEmailListOut {
  /** The email on the card of the sale's customer; null for whoever may not see it. */
  customer_email: string | null;
  /** The newest first. */
  emails: ReceiptEmailOut[];
  /** The business’s own addresses the reader may send it from; none: only ERPlora’s. */
  senders: string[];
  /** Whom the reader may send it to from ERPlora’s address: themselves first, then the business’s people they may see. */
  recipients: MailRecipient[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'sale.sale.list': { input: SaleListIn; output: Page<SaleRow> };
    'sale.sale.payment_methods': { input: SaleMethodListIn; output: Page<SaleMethodRow> };
    'sale.sale.get': { input: SaleRefIn; output: SaleOut };
    'sale.sale.by_idempotency_key': { input: SaleByKeyIn; output: SaleByKeyOut };
    'sale.sale.complete': { input: CompleteIn; output: SaleOut };
    'sale.sale.complete_over_limit': { input: CompleteIn; output: SaleOut };
    'sale.sale.void': { input: VoidIn; output: SaleOut };
    'sale.sale.print': { input: SalePrintIn; output: PaperOut };
    /** The receipt as a PDF, the paper the receipt printer prints. */
    'sale.sale.pdf': { input: SalePrintIn; output: ServerFile };
    'sale.sale.issue_documents': { input: SaleRefIn; output: SaleOut };
    'sale.email.send': { input: SendReceiptEmailIn; output: ReceiptEmailOut };
    'sale.email.list': { input: { sale_id: string }; output: ReceiptEmailListOut };
    'sale.letterhead.get': { input: { sale_id?: string }; output: LetterheadOut };
  }
}
