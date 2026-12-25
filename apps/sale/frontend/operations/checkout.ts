// Types of apps/sale/schemas/checkout.py for the SDK; what they follow, in ./fields.ts.
import type { DocumentType, IdType } from './fields';
import type { ComboLineIn, OpenLineIn, ProductLineIn, ServiceLineIn } from './lines';

/** An open check (all its lines or `line_ids`) or loose lines; never both. */
export interface ChargeLinesIn {
  order_id?: string;
  line_ids?: string[];
  lines?: ProductLineIn[];
  open_lines?: OpenLineIn[];
  service_lines?: ServiceLineIn[];
  combo_lines?: ComboLineIn[];
  /** Counter sale only. */
  discount_percent?: string | number;
  /** Counter sale only, cents. */
  discount_amount?: number;
}

export type PreviewIn = ChargeLinesIn;

export interface PaymentIn {
  method_id?: string;
  /** Its name or its type (cash, card…). */
  method?: string;
  /** Cents; absent = what is left to pay. */
  amount?: number;
  /** Cash: what was handed over. */
  tendered?: number;
  reference?: string;
}

export interface CompleteIn extends ChargeLinesIn {
  /** Born when the charge sheet opens and reused on every retry. */
  idempotency_key: string;
  order_version?: number;
  payments?: PaymentIn[];
  document_type?: DocumentType;
  customer_id?: string;
  /** Name, phone or email when the id is not known. */
  customer?: string;
  customer_name?: string;
  customer_tax_id?: string;
  customer_address?: string;
  customer_country?: string;
  customer_id_type?: IdType;
  staff_id?: string | null;
  appointment_id?: string | null;
  notes?: string;
}

/** One row per fiscal key (tax, regime, qualification, exemption cause, rates) and component. */
export interface BreakdownOut {
  rate_pct: string;
  label: string;
  /** vat, surcharge, igic, ipsi… */
  tax_type: string;
  /** VAT regime key (01 = general). */
  regime: string;
  qualification: 'subject' | 'subject_reverse' | 'exempt' | 'not_subject' | 'not_subject_location' | string;
  /** E1–E8 on an exempt key. */
  exempt_reason: string;
  base: number;
  tax: number;
}

/** What Invoicing answered for the fiscal document of a write; empty on a sale charged before. */
export type FiscalStatus = '' | 'issued' | 'pending' | 'unavailable' | 'none';

export interface PreviewLineOut {
  order_line_id: string | null;
  name: string;
  quantity: string;
  unit: string;
  /** Frozen price in cents, per `price_quantity` of `pricing_unit`. */
  unit_price: number;
  price_quantity: string;
  pricing_unit: string;
  discount_percent: string;
  is_gift: boolean;
  service_id: string | null;
  paid_by_voucher: boolean;
  voucher_name: string;
  voucher_remaining: number | null;
  tax_category_key: string;
  tax_rate: string;
  net_amount: number;
  tax_amount: number;
  line_total: number;
  /** With its own discount and before the check's, in the prices' mode: what its row of the bill says. */
  listed_amount: number;
  /** The options charged inside the line. */
  modifiers: string[];
  /** The line's note, as its bill and its ticket print it. */
  notes: string;
  /** An option of another tax category, charged on a line of its own under its dish. */
  is_child: boolean;
  /** SALE-F12: the menu this line charges, or a dish of (split per dish); empty otherwise. */
  combo_name: string;
  /** The dishes of a menu charged in one line. */
  components: string[];
}

export interface PreviewOut {
  order_id: string | null;
  order_version: number | null;
  lines_count: number;
  tax_included: boolean;
  subtotal: number;
  tax_total: number;
  /** Every discount given. */
  discount_amount: number;
  discount_percent: string;
  /** What the ticket discount (its percent and its fixed amount) takes off this charge. */
  ticket_discount_amount: number;
  gift_total: number | null;
  total: number;
  breakdown: BreakdownOut[];
  lines: PreviewLineOut[];
  /** The whole operation the cash limit looks at: on a check charged in parts, what it already charged
   *  plus all it has left (Ley 7/2012, art. 7); otherwise `total`. */
  operation_total: number;
  /** From this operation total on, no cash at all, in cents of `limits_currency` (Spain: 100000); null = no limit. */
  cash_limit: number | null;
  /** Above this total, only an invoice, in cents of `limits_currency` (Spain: 300000); null = no limit. */
  ticket_limit: number | null;
  /** The currency (ISO 4217) the law writes both limits in, whatever the business charges in: `EUR`. */
  limits_currency: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'sale.checkout.preview': { input: PreviewIn; output: PreviewOut };
  }
}
