// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface CheckLineOut {
  /** The check's line in Sales. */
  id: string;
  /** Its name. */
  name: string;
  /** Its quantity. */
  quantity: string;
  /** The unit of its quantity. */
  unit: string;
  /** What it is ordered with. */
  modifiers: string[];
  /** The dishes of a set menu. */
  components: string[];
  /** An option charged on a line of its own, under its dish. */
  is_child: boolean;
  /** What it comes to, in cents. */
  amount: number;
}

export interface CountOut {
  /** How many refunds of online payments are left to settle. */
  count: number;
}

export interface DecidedOut {
  /** The online payment. */
  id: string;
  /** How it is now. `unconfirmed`: the customer went to Redsys's page and its confirmation has not arrived; `paid`: the check is charged; `not_paid`: the bank did not authorise it, the customer cancelled or a person marked it not paid; `refund_pending`: money of it is left to give back; `refunded` / `partly_refunded`: Redsys gave back all of it or a part; `test`: made with Redsys's test environment on the production Hub, it charged nothing. */
  status: 'unconfirmed' | 'paid' | 'not_paid' | 'refund_pending' | 'refunded' | 'partly_refunded' | 'test';
}

export interface KeyIn {
  /** The signing key shown in Redsys's portal, typed by the person on the screen; it is never shown again. */
  key: string;
}

export interface PaymentListIn {
  /** Words of the check's title or of the order number. */
  search?: string | null;
  /** Only the payments in this status. `unconfirmed`: the customer went to Redsys's page and its confirmation has not arrived; `paid`: the check is charged; `not_paid`: the bank did not authorise it, the customer cancelled or a person marked it not paid; `refund_pending`: money of it is left to give back; `refunded` / `partly_refunded`: Redsys gave back all of it or a part; `test`: made with Redsys's test environment on the production Hub, it charged nothing. */
  status?: 'unconfirmed' | 'paid' | 'not_paid' | 'refund_pending' | 'refunded' | 'partly_refunded' | 'test' | null;
  /** How many payments to return (1 to 100). */
  limit?: number;
  /** How many payments to skip, to read the next pages. */
  offset?: number;
  /** Column to sort by. */
  sort?: 'created_at' | 'title' | 'amount' | 'order_number' | 'status';
  /** Sort direction. */
  dir?: 'asc' | 'desc';
}

export interface PaymentOut {
  /** The online payment. */
  id: string;
  /** When the customer went to pay: ISO 8601, in UTC. */
  created_at: string;
  /** The check's title in Sales, «Mesa 4». */
  title: string;
  /** What the customer paid, in euro cents, taxes included. */
  amount: number;
  /** What Redsys has given back of it, in euro cents, taxes included. */
  refunded: number;
  /** The number the payment has in Redsys's portal: the year, the month and a counter, 12 digits. */
  order_number: string;
  /** `unconfirmed`: the customer went to Redsys's page and its confirmation has not arrived; `paid`: the check is charged; `not_paid`: the bank did not authorise it, the customer cancelled or a person marked it not paid; `refund_pending`: money of it is left to give back; `refunded` / `partly_refunded`: Redsys gave back all of it or a part; `test`: made with Redsys's test environment on the production Hub, it charged nothing. */
  status: 'unconfirmed' | 'paid' | 'not_paid' | 'refund_pending' | 'refunded' | 'partly_refunded' | 'test';
  /** Whether its receipt is left to print. */
  receipt_pending: boolean;
  /** What the customer paid, line by line, before the check's discount. */
  lines: CheckLineOut[];
  /** What the check's discount took off the lines, in euro cents, taxes included. */
  discount: number;
  /** The bank's authorisation code; empty without one. */
  authorization_code: string;
  /** Redsys's environment it was made in: test or live. */
  environment: 'test' | 'live';
  /** The sale that charged it. */
  sale: PaymentSaleOut | null;
  /** The money of it to give back, newest first. */
  refunds: PaymentRefundOut[];
  /** Who decided it by hand; empty: nobody. */
  decided_by: string;
  /** No person did it (decided_by): the platform (the system, an automation, a recovery). */
  decided_by_platform: boolean;
  /** When it was decided by hand: ISO 8601, in UTC; none before. */
  decided_at: string | null;
}

export interface PaymentPage {
  /** The payments of this page, newest first. */
  rows: PaymentRowOut[];
  /** How many payments there are, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The payments skipped before this page. */
  offset: number;
}

export interface PaymentRefIn {
  /** The online payment, as redsys.payment.list gives it. */
  id: string;
}

export interface PaymentRefundOut {
  /** The refund. */
  id: string;
  /** What it gives back, in euro cents, taxes included. */
  amount: number;
  /** Why the money goes back. `rejected`: Redsys authorised the payment but Sales could not charge the check, so all of it goes back; `refunded`: the sale was refunded in Sales by «Online payment»; `voided`: the sale was voided in Sales. */
  reason: 'rejected' | 'refunded' | 'voided';
  /** `pending`: to ask Redsys for; `sending`: Redsys is being asked; `done`: Redsys gave it back, or a person marked it returned; `failed`: Redsys refused it or did not answer, and a person settles it. */
  status: 'pending' | 'sending' | 'done' | 'failed';
  /** What Redsys answered: 0900 when it gave the money back, another response or an error such as SIS0057; empty when it did not answer. */
  response_code: string;
  /** When it was asked for: ISO 8601, in UTC. */
  created_at: string;
  /** Who settled it by hand; empty: nobody. */
  resolved_by: string;
  /** No person did it (resolved_by): the platform (the system, an automation, a recovery). */
  resolved_by_platform: boolean;
  /** When it was settled by hand: ISO 8601, in UTC; none before. */
  resolved_at: string | null;
}

export interface PaymentRowOut {
  /** The online payment. */
  id: string;
  /** When the customer went to pay: ISO 8601, in UTC. */
  created_at: string;
  /** The check's title in Sales, «Mesa 4». */
  title: string;
  /** What the customer paid, in euro cents, taxes included. */
  amount: number;
  /** What Redsys has given back of it, in euro cents, taxes included. */
  refunded: number;
  /** The number the payment has in Redsys's portal: the year, the month and a counter, 12 digits. */
  order_number: string;
  /** `unconfirmed`: the customer went to Redsys's page and its confirmation has not arrived; `paid`: the check is charged; `not_paid`: the bank did not authorise it, the customer cancelled or a person marked it not paid; `refund_pending`: money of it is left to give back; `refunded` / `partly_refunded`: Redsys gave back all of it or a part; `test`: made with Redsys's test environment on the production Hub, it charged nothing. */
  status: 'unconfirmed' | 'paid' | 'not_paid' | 'refund_pending' | 'refunded' | 'partly_refunded' | 'test';
  /** Whether its receipt is left to print. */
  receipt_pending: boolean;
  /** The sale in Sales that charged it; none before it is charged. */
  sale_id: string | null;
  /** Its receipt: left to print or printed; none before it is charged. */
  receipt: 'pending' | 'printed' | null;
}

export interface PaymentSaleOut {
  /** The sale in Sales. */
  id: string;
  /** Its number. */
  number: string;
  /** Whether Sales lets the caller open it: everyone's sales, or one of theirs. */
  opens: boolean;
}

export interface PrintIn {
  /** The online payment, as redsys.payment.list gives it. */
  id: string;
  /** The device printed its document itself, as no receipt printer takes it: only noted. */
  on_device?: boolean;
}

export interface ReceiptOut {
  /** The online payment. */
  id: string;
  /** Whether it prints as «DUPLICATE»: once its receipt came out, never before. */
  duplicate: boolean;
  /** The sale that charged it, as its paper prints it. */
  sale: SaleSaleOut;
  /** The business on its paper. */
  letterhead: SaleLetterheadOut;
  /** What Sales' settings print on it. */
  settings: ReceiptSettingsOut;
  /** VeriFactu's record of its fiscal document, whose QR the paper carries; none without VeriFactu or before VeriFactu sealed it. */
  record: ReceiptRecordOut | null;
}

export interface ReceiptRecordOut {
  /** The AEAT's link to check the ticket, which its QR holds. */
  qr_url: string;
  /** Its QR as an SVG data URI. */
  qr_svg: string;
  /** The AEAT's CSV once it accepted the record; empty before. */
  csv: string;
}

export interface ReceiptSettingsOut {
  /** The footer the business wrote in Sales' settings, printed at its end. */
  receipt_footer: string;
}

export interface RefundOut {
  /** The refund. */
  id: string;
  /** What it gives back, in euro cents, taxes included. */
  amount: number;
  /** Why the money goes back. `rejected`: Redsys authorised the payment but Sales could not charge the check, so all of it goes back; `refunded`: the sale was refunded in Sales by «Online payment»; `voided`: the sale was voided in Sales. */
  reason: 'rejected' | 'refunded' | 'voided';
  /** `pending`: to ask Redsys for; `sending`: Redsys is being asked; `done`: Redsys gave it back, or a person marked it returned; `failed`: Redsys refused it or did not answer, and a person settles it. */
  status: 'pending' | 'sending' | 'done' | 'failed';
  /** What Redsys answered: 0900 when it gave the money back, another response or an error such as SIS0057; empty when it did not answer. */
  response_code: string;
  /** When it was asked for: ISO 8601, in UTC. */
  created_at: string;
  /** Who settled it by hand; empty: nobody. */
  resolved_by: string;
  /** No person did it (resolved_by): the platform (the system, an automation, a recovery). */
  resolved_by_platform: boolean;
  /** When it was settled by hand: ISO 8601, in UTC; none before. */
  resolved_at: string | null;
  /** Its online payment. */
  payment_id: string;
  /** The check's title in Sales, «Mesa 4». */
  title: string;
  /** The number the payment has in Redsys's portal. */
  order_number: string;
}

export interface SettingsIn {
  /** The merchant code (FUC) the business's bank gave it, up to 9 characters. */
  merchant_code?: string | null;
  /** The terminal number the bank gave with the merchant code, up to 3 characters. */
  terminal?: string | null;
  /** `test`: Redsys's test environment; `live`: the real one, only on the production Hub. */
  environment?: 'test' | 'live' | null;
  /** Customers see their check on their table's page and pay it by card; it needs the merchant code, the terminal and the key saved. */
  table_payments?: boolean | null;
}

export interface SettingsOut {
  /** The merchant code (FUC); empty until it is saved. */
  merchant_code: string;
  /** The terminal number; empty until it is saved. */
  terminal: string;
  /** Whether a secret key this Hub can sign with is saved. The key itself is never given. */
  key_saved: boolean;
  /** `test` or `live`, the one the next payments use. */
  environment: 'test' | 'live';
  /** Whether the live environment can be chosen on this Hub: on production only. */
  live_allowed: boolean;
  /** Whether a payment with the test environment charges the check on this Hub: never on production. */
  test_payments_charge: boolean;
  /** Customers pay their check by card from their table's page. */
  table_payments: boolean;
  /** Whether the merchant code, the terminal and the key are all there to charge with. */
  ready: boolean;
  /** Whether this server can keep secret keys. */
  key_storage_available: boolean;
}

export interface SettleIn {
  /** The refund, as redsys.payment.get lists it in the payment's refunds. */
  id: string;
}

export interface SettledOut {
  /** The refund's online payment. */
  id: string;
  /** How the payment is now. `unconfirmed`: the customer went to Redsys's page and its confirmation has not arrived; `paid`: the check is charged; `not_paid`: the bank did not authorise it, the customer cancelled or a person marked it not paid; `refund_pending`: money of it is left to give back; `refunded` / `partly_refunded`: Redsys gave back all of it or a part; `test`: made with Redsys's test environment on the production Hub, it charged nothing. */
  status: 'unconfirmed' | 'paid' | 'not_paid' | 'refund_pending' | 'refunded' | 'partly_refunded' | 'test';
}

export interface ToPrintOut {
  /** How many receipts of online payments are left to print. */
  count: number;
}

/** One entry per fiscal key (tax, regime, qualification, exemption cause, rates) and component: the shape Invoicing declares. A sale charged before the key was kept reads as subject VAT. */
export interface SaleBreakdownOut {
  /** The rate. */
  rate_pct: string;
  /** vat, or the component's name (surcharge…). */
  label: string;
  /** The component's tax: vat, surcharge, igic, ipsi… */
  tax_type: string;
  /** The VAT regime key of the rule (01 = general). */
  regime: string;
  /** subject, subject_reverse, exempt, not_subject or not_subject_location. */
  qualification: string;
  /** The exemption cause (E1–E8) of an exempt key. */
  exempt_reason: string;
  /** Taxable base of the key, in cents. */
  base: number;
  /** Tax of this component of the key, in cents. */
  tax: number;
}

export interface SaleLetterheadOut {
  /** The sale it was asked for, if any. */
  sale_id: string | null;
  /** The business's name on paper: the issuer's legal name. */
  name: string;
  /** The business's tax ID as the paper prints it (ESB12345674 while registered for intra-EU operations, ROI); empty without an issuer. */
  tax_id: string;
  /** What goes under the name: the address, then the receipt header's lines. */
  lines: string[];
}

export interface SalePaperOut {
  /** True: Printing queued it for its printer. False, only for the charge's own paper: Printing is not on, no printer takes it, its fiscal document is still pending or Printing refused it — the device prints the screen's paper, unless Printing's settings leave the bill and the receipt to the device with its own receipt printer and this device is not it: then nothing prints here. A reprint or a bill that is not queued fails and says why. */
  queued: boolean;
  /** Its job in the printing queue. */
  job_id: string | null;
  /** The printer it went to. */
  printer: string | null;
  /** True: queued, but nothing has come out yet, as no device that prints that printer is on now (none is set up in Printing › Devices, or the ones there gave no news in the last 90 s): it waits in the queue and prints once one is. */
  waits_for_device: boolean;
}

export interface SaleSaleDishOut {
  /** The dish's product (Inventory). */
  product_id: string;
  /** Its name. */
  product_name: string;
  /** How many in one menu. */
  quantity: number;
  /** The options of Modifiers charged inside it, as the receipt names them. */
  modifiers: string[];
}

export interface SaleSaleLineOut {
  /** The line's id. */
  id: string;
  /** Its place. */
  position: number;
  /** The check's line it came from. */
  order_line_id: string | null;
  /** Inventory's product. */
  product_id: string | null;
  /** The open price's department. */
  department_id: string | null;
  /** Name. */
  name: string;
  /** SKU. */
  sku: string;
  /** A service. */
  is_service: boolean;
  /** Unit. */
  unit: string;
  /** Quantity. */
  quantity: string;
  /** Price in cents, per price_quantity of pricing_unit. */
  unit_price: number;
  /** Quantity the price refers to. */
  price_quantity: string;
  /** Unit the price refers to. */
  pricing_unit: string;
  /** Line discount in %. */
  discount_percent: string;
  /** A comp. */
  is_gift: boolean;
  /** Why. */
  gift_reason: string;
  /** Note. */
  notes: string;
  /** Who served it. */
  staff_id: string | null;
  /** Services' service, if it is one. */
  service_id: string | null;
  /** A voucher session paid it (at 0). */
  paid_by_voucher: boolean;
  /** The voucher that paid it. */
  voucher_name: string;
  /** Tax category. */
  tax_category_key: string;
  /** Rate. */
  tax_rate: string;
  /** Country of the rule. */
  tax_country_code: string;
  /** Region of the rule; empty = the whole country. */
  tax_region_code: string;
  /** Tax's rule. */
  tax_rule_id: string | null;
  /** Base in cents. */
  net_amount: number;
  /** Tax in cents. */
  tax_amount: number;
  /** Total in cents. */
  line_total: number;
  /** Units that came back with refunds. */
  returned_quantity: string;
  /** The options charged inside the line, as the receipt prints them under it. */
  modifiers: string[];
  /** The line of the dish an option of another tax category hangs from. */
  parent_line_id: string | null;
  /** The menu of Menus this line charges, or a dish of. */
  combo_id: string | null;
  /** That menu's name: the receipt's header of its dishes. */
  combo_name: string;
  /** The dishes of the menu charged in this line. */
  components: SaleSaleDishOut[];
}

export interface SaleSaleOut {
  /** The sale's id. */
  id: string;
  /** The sale's number, AAAAMMDD-NNNN; not its ticket's, which is `invoice_number`. */
  number: string;
  /** Its business day. */
  business_day: string;
  /** completed, voided or refunded. */
  status: 'completed' | 'voided' | 'refunded';
  /** ticket or invoice. */
  document_type: 'ticket' | 'invoice';
  /** The check it came from. */
  order_id: string | null;
  /** The customer's card. */
  customer_id: string | null;
  /** The customer's name as printed. */
  customer_name: string;
  /** The recipient's tax ID, on a full invoice; empty on a ticket. */
  customer_tax_id: string;
  /** The recipient's address, on a full invoice; empty on a ticket. */
  customer_address: string;
  /** Who served it. */
  staff_id: string | null;
  /** The appointment it charged. */
  appointment_id: string | null;
  /** Prices include VAT. */
  tax_included: boolean;
  /** ISO 4217 currency it was charged in: the business's then, never rewritten. */
  currency: string;
  /** The decimals of its currency as the server counts them (0 in JPY). */
  currency_decimals: number;
  /** Taxable base in cents. */
  subtotal: number;
  /** Tax in cents. */
  tax_total: number;
  /** Ticket discount in %. */
  discount_percent: string;
  /** Every discount given, in cents. */
  discount_amount: number;
  /** Comps at cost, in cents (empty without the costs). */
  gift_total: number | null;
  /** Total charged, in cents. */
  total: number;
  /** Handed over, in cents. */
  tendered_total: number;
  /** Change given, in cents. */
  change_total: number;
  /** Refunded so far, in cents. */
  refunded_total: number;
  /** What can still be refunded, in cents. */
  refundable_total: number;
  /** Lines paid with a voucher whose session has not come back yet. */
  sessions_to_return: number;
  /** The methods it was paid with, once each in the order they were tendered («Cash + Card»). */
  payment_method_name: string;
  /** Base and tax by fiscal key. */
  breakdown: SaleBreakdownOut[];
  /** Notes. */
  notes: string;
  /** When it was voided. */
  voided_at: string | null;
  /** Who voided it. */
  voided_by: string;
  /** No person did it (voided_by): the platform (the system, an automation, a recovery). */
  voided_by_platform: boolean;
  /** Why. */
  void_reason: string;
  /** When it was charged. */
  created_at: string;
  /** Who charged it. */
  created_by: string;
  /** No person did it (created_by): the platform (the system, an automation, a recovery). */
  created_by_platform: boolean;
  /** Its lines. */
  lines: SaleSaleLineOut[];
  /** Its tenders. */
  payments: SaleSalePaymentOut[];
  /** Its fiscal document, issued by Invoicing in the same charge: issued; pending (Invoicing refused now, e.g. no issuer yet, and issues it later on its own); unavailable (no Invoicing: a ticket without fiscal document). */
  invoice_status: '' | 'issued' | 'pending' | 'unavailable' | 'none';
  /** Its fiscal document in Invoicing. */
  invoice_id: string | null;
  /** The number of its fiscal document in its series (TICKET-2026-000001, FACT-2026-000001); empty while it has none. The paper prints it. */
  invoice_number: string;
  /** F2 (ticket) or F1 (invoice); empty while it has none. */
  invoice_type: string;
  /** The code its ticket prints under a QR of its own, for the customer to ask for the full invoice on the business's public page; none for a full invoice or without Invoicing. */
  receipt_code: string | null;
  /** The rectifying invoice of its void, as Invoicing answered; empty if not voided. */
  void_invoice_status: '' | 'issued' | 'pending' | 'unavailable' | 'none';
  /** The number of the rectifying invoice of its void. */
  void_invoice_number: string;
  /** A fiscal document of it waits (its own, its void's or a refund's): «Issue now» issues it. */
  documents_pending: boolean;
  /** True: this attempt had already been charged; nothing new was recorded. */
  already: boolean;
  /** The charge only: whether its receipt (or the drawer's order) went to the printing queue, to which printer; not queued, the device prints the screen's paper. */
  printed: SalePaperOut | null;
}

export interface SaleSalePaymentOut {
  /** The leg's id. */
  id: string;
  /** Order taken. */
  position: number;
  /** Payment method. */
  method_id: string;
  /** Its name as charged (translated if it is a factory one). */
  method_name: string;
  /** cash, card, transfer or other. */
  method_type: 'cash' | 'card' | 'transfer' | 'other';
  /** Amount in cents. */
  amount: number;
  /** Handed over, in cents. */
  tendered: number;
  /** Change given, in cents. */
  change: number;
  /** Reference. */
  reference: string;
  /** What another app added to this leg (a tip), in cents: never part of the sale. */
  extra: number;
  /** What that added amount is (e.g. «Tip»); empty when nothing was added. */
  extra_label: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** Counts the online payments whose receipt is left to print, the number the notice centre shows; the payments themselves are in redsys.payment.list. */
    'redsys.payment.count_to_print': { input: Record<string, never>; output: ToPrintOut };
    /** Reads one online payment by its id, in full: its lines, the check's discount, the bank's authorisation code, the environment, its sale in Sales and its refunds. Also who decided it by hand and when, and whether the caller may open its sale. The payments are listed by redsys.payment.list. */
    'redsys.payment.get': { input: PaymentRefIn; output: PaymentOut };
    /** Lists the online payments customers made or started from their table's QR, newest first, searched by check or order number and filtered by status. A page at a time. Each row has when, the check («Mesa 4»), the amount and what was given back, the order number in Redsys's portal, the status and whether its receipt is left to print. One payment in full is redsys.payment.get. */
    'redsys.payment.list': { input: PaymentListIn; output: PaymentPage };
    /** Settles an unconfirmed online payment as not paid, when its order is not in Redsys's portal or shows declined there: the table's check stays as it was. No person can take it back; only a later confirmation from Redsys changes it. A payment already confirmed or decided is refused; redsys.payment.mark_paid is the opposite. */
    'redsys.payment.mark_not_paid': { input: PaymentRefIn; output: DecidedOut };
    /** Settles an unconfirmed online payment as paid, once its order shows authorised in Redsys's portal: it charges the table's check. It charges it by «Online payment», as Redsys's confirmation does, with its fiscal document and its receipt; if the check can no longer be charged, the money is left to give back. A payment already confirmed or decided is refused; redsys.payment.mark_not_paid is the opposite. */
    'redsys.payment.mark_paid': { input: PaymentRefIn; output: DecidedOut };
    /** Prints the receipt of an online payment on the business's receipt printer: the original while it is pending, a duplicate after. The payment stops waiting for it. With on_device, the device printed it itself and it is only noted. A payment without a sale is refused, and so is a print without a receipt printer or with the sale's fiscal document still pending. It creates no fiscal document. */
    'redsys.payment.print_receipt': { input: PrintIn; output: SalePaperOut };
    /** Reads the document of an online payment's sale for the device to print it itself, with the QR of its VeriFactu record. It brings the sale, the letterhead and the footer of Sales' settings. It prints and marks nothing: redsys.payment.print_receipt prints it on the receipt printer, or notes that the device printed it. A payment without a sale is refused. */
    'redsys.payment.receipt': { input: PaymentRefIn; output: ReceiptOut };
    /** Counts the refunds of online payments left to a person: those Redsys refused or did not answer, and those on their way for longer than two minutes. None is asked again by itself; each is settled with redsys.refund.retry or redsys.refund.mark_done. */
    'redsys.refund.count_pending': { input: Record<string, never>; output: CountOut };
    /** Reads one refund of an online payment by its id: its amount, why and how it is, what Redsys answered, and its payment's check and order number. A payment may have several refunds; redsys.payment.get lists them with their payment. */
    'redsys.refund.get': { input: SettleIn; output: RefundOut };
    /** Settles as returned one refund of an online payment that Redsys did not make here but that is already made in Redsys's portal: nothing is asked of Redsys. Who settled it and when is kept, and once none is left its payment shows as refunded or partly refunded. A refund already settled, or asked for less than two minutes ago, is refused. */
    'redsys.refund.mark_done': { input: SettleIn; output: SettledOut };
    /** Asks Redsys again, once, for one refund of an online payment that Redsys refused or did not answer, or that stayed on its way for longer than two minutes. When Redsys did not answer, the first request may have reached it, and the money would go back twice: Redsys's portal shows whether it was made. A refund made or asked for less than two minutes ago is refused; redsys.refund.mark_done settles one already made in the portal. */
    'redsys.refund.retry': { input: SettleIn; output: SettledOut };
    /** Reads the Redsys settings, the bank's online terminal customers pay their table's check with: merchant code, terminal and test or live environment. It also says whether customers pay from their table's page, whether the details are complete to charge and whether a secret key is saved, never the key itself. redsys.settings.update changes them. */
    'redsys.settings.get': { input: Record<string, never>; output: SettingsOut };
    /** Saves, sealed, the secret key the business signs its Redsys payments with, replacing the one saved before; it is never shown again. It answers with the settings, which say only whether a key is saved. The rest of the settings change with redsys.settings.update. */
    'redsys.settings.set_key': { input: KeyIn; output: SettingsOut };
    /** Changes the Redsys settings: the merchant code, the terminal, the test or live environment and whether customers pay their table's check by card. Only the fields sent change. The live environment is refused outside the production Hub, and paying from the table without the merchant code, the terminal and the key. The secret key is saved apart, with redsys.settings.set_key. */
    'redsys.settings.update': { input: SettingsIn; output: SettingsOut };
  }
}
