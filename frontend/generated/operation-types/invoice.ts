// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

/** One of the business's people a letter from ERPlora's address may go to, who forwards it. */
export interface BaseMailRecipientOut {
  /** How the business names them. */
  name: string;
  /** Their email, the one the letter goes to. */
  email: string;
}

/** What an app's read of the names its assistant's card shows answers for a record (``exactly_one``). */
export interface BaseRecordNameOut {
  /** What the screens of its app call it, in the reader's language. */
  name: string;
}

export interface AllocationOut {
  series_code: string;
  year: number;
  sequence: number;
  number: string;
  invoice_id: string;
  invoice_type: 'F1' | 'F2' | 'F3' | 'R1' | 'R2' | 'R3' | 'R4' | 'R5';
  issued_at: string;
}

export interface AllocationsIn {
  /** Rows per page, 1 to 100. */
  limit?: number;
  /** Rows to skip. */
  offset?: number;
  /** Free text to search. Number or series code. */
  search?: string | null;
  /** Only this series code. */
  code?: string | null;
  /** Only this year. */
  year?: number | null;
}

export interface BlockIn {
  /** text, annex or lines. */
  kind: 'text' | 'annex' | 'lines';
  /** Its title; may be empty. */
  title?: string;
  /** Its plain text, with its line breaks. */
  body?: string;
}

export interface BlockOut {
  kind: 'text' | 'annex' | 'lines';
  title: string;
  body: string;
}

export interface BreakdownOut {
  /** Tax family: vat, igic, ipsi… */
  tax: string;
  /** AEAT regime key (01 general). */
  regime: string;
  /** subject, subject_reverse, exempt, not_subject, not_subject_location. */
  qualification: 'subject' | 'subject_reverse' | 'exempt' | 'not_subject' | 'not_subject_location';
  /** AEAT exemption cause (E1…E6) of an exempt key. */
  exempt_reason: string;
  /** Main rate, %. */
  rate: string;
  /** Equivalence surcharge rate, % (0 = none). */
  surcharge_rate: string;
  /** Taxable base, cents. */
  base: number;
  /** Quota of the main rate, cents. */
  quota: number;
  /** Quota of the surcharge, cents. */
  surcharge_quota: number;
}

/** The invoice in force of a sale (its full invoice if its ticket was replaced). */
export interface BySourceIn {
  /** Id of the sale. */
  sale_id?: string | null;
  /** Number of the sale as printed on its ticket, such as 20261014-0003. Either this or sale_id. */
  sale?: string | null;
}

export interface BySourceOut {
  found: boolean;
  invoice: InvoiceOut | null;
  /** The sale's number of the day, as its ticket prints it. */
  sale_number: string;
}

/** Inventory or Services while it is not on, for whoever could read its catalog. */
export interface CatalogAppNotOn {
  /** Its name, as the Apps screen says it. */
  name: string;
  /** What it is for, as the Apps screen says it. */
  summary: string;
  /** It is off and this person may turn it on. */
  may_turn_on: boolean;
}

export interface CatalogItemListIn {
  /** Part of the name or the SKU, without minding case or accents. */
  search?: string | null;
  /** How many items to return (1 to 50). */
  limit?: number;
}

export interface CatalogItemOut {
  /** product (Inventory) or service (Services). */
  source: 'product' | 'service';
  /** The product's or the service's id. */
  id: string;
  /** Its name, and the quantity its price is for when that is not one unit (e.g. «Saffron (100 g)»). */
  description: string;
  /** Its code; empty when it has none. */
  sku: string;
  /** Its price without tax, in cents, as an item's unit_price: a price that includes the tax (Sales' «Prices include VAT»; without Sales, it does) has it taken out. Empty while no tax rule applies to it. */
  unit_price: number | null;
  /** The rate of its tax category today, %; empty while no tax rule applies. */
  tax_rate: string | null;
  /** Its tax category, which says how it is taxed (exempt, for one). */
  tax_category_key: string;
  /** Why it cannot be taken into a line yet: no tax rule applies to its tax category. Empty when it can. */
  no_tax_rule: string;
}

export interface CatalogItemsOut {
  /** The catalogs this person can take items from: the apps on that they may read. */
  sources: ('product' | 'service')[];
  /** The items found, by name. */
  rows: CatalogItemOut[];
  /** Inventory or Services when it is not on in this business: its catalog was not searched. */
  apps_not_on: CatalogAppNotOn[];
}

export interface CategoryRateOut {
  tax_category_key: string;
  /** Its rate that day, %; none when it has no rule that day. */
  tax_rate: string | null;
  /** Its equivalence surcharge that day, %, on top of the rate; 0 without one. */
  surcharge_rate: string;
}

export interface CategoryRatesIn {
  /** The keys of the tax categories. */
  categories?: string[];
  /** The document's date; today when left out. */
  date?: string | null;
}

export interface CategoryRatesOut {
  rates: CategoryRateOut[];
}

export interface ConvertLineIn {
  /** item (the default), section (a title that groups the items under it, with their subtotal) or note (a line of text). A section or a note carries only its description. */
  kind?: 'item' | 'section' | 'note';
  /** What is quoted. */
  description: string;
  /** Quantity, up to three decimals. */
  quantity?: number | string | null;
  /** Unit price WITHOUT tax, in cents. */
  unit_price?: number | null;
  /** Tax category of the Taxes app (key, name or alias): its rule today gives the rate and the qualification. Without it, tax_rate is charged as domestic VAT, subject. */
  tax_category_key?: string | null;
  /** Tax % of the line when it has no tax category, of the business's territory (VAT, IGIC or IPSI), such as 21, 10 or 4. */
  tax_rate?: number | string | null;
  /** Product of the Inventory app it refers to, if any. */
  product_id?: string | null;
  /** Service of the Services app it refers to, if any. */
  service_id?: string | null;
  /** Position of the quote's item this row invoices (the position of a line of invoice.quote.get): its quantity counts as invoiced on that item. Leave it out on a row of the invoice's own. */
  quote_position?: number | null;
}

export interface CustomerOut {
  /** The customer's name, as the documents carry it. */
  name: string;
  /** What was invoiced to them without tax, in cents. */
  base: number;
}

/** The printable document of an invoice. */
export interface DocumentIn {
  /** Id of the invoice (from a list or a lookup). */
  invoice_id?: string | null;
  /** Number of the invoice as printed, such as FACT-2026-000012. Either this or invoice_id. */
  number?: string | null;
  /** Mark the paper as a copy (a reprint). */
  duplicate?: boolean;
}

/** Another document this one is linked with: an invoice's quote, a quote's invoice. */
export interface DocumentLinkOut {
  id: string;
  number: string;
  /** Whether whoever asks may open it; if not, only its number is shown. */
  can_open: boolean;
}

export interface DocumentOut {
  invoice_id: string;
  number: string;
  /** The A4 document, a whole HTML page in the reader's language. */
  html: string;
}

/** The A4 of an invoice or a quote as its screen shows it: the page its PDF is printed from. */
export interface DocumentPageOut {
  /** The A4, a whole HTML page. */
  html: string;
}

/** The copy of the PDF one email of an invoice carried. */
export interface EmailCopyIn {
  /** Id of the invoice (from a list or a lookup). */
  invoice_id?: string | null;
  /** Number of the invoice as printed, such as FACT-2026-000012. Either this or invoice_id. */
  number?: string | null;
  /** Id of the email, one of those its list gives; only one it says copied has a copy. */
  email_id: string;
}

/** The PDF one email carried, the very file its customer got. */
export interface EmailCopyOut {
  /** The file's name: the document's number. */
  filename: string;
  /** The file's type, a PDF. */
  content_type: string;
  /** The PDF, in base64. */
  content_base64: string;
}

/** The emails of an invoice. */
export interface EmailListIn {
  /** Id of the invoice (from a list or a lookup). */
  invoice_id?: string | null;
  /** Number of the invoice as printed, such as FACT-2026-000012. Either this or invoice_id. */
  number?: string | null;
}

export interface EmailListOut {
  /** The email on the customer's card, the one proposed; empty without one. */
  customer_email: string | null;
  /** The newest first. */
  emails: InvoiceEmailOut[];
  /** The business's own addresses the reader may send it from (send_from); none: only ERPlora's. */
  senders: string[];
  /** Whom the reader may send it to from ERPlora's address: themselves first and, if they see the team's contact details, the rest of the business's people. */
  recipients: BaseMailRecipientOut[];
}

/** A refund of the Sales app (also the payload of ``sale.sale.refunded``, whose other keys are ignored). */
export interface FromRefundIn {
  /** Id of the refund document of the Sales app. */
  refund_id: string;
}

/** The sale charged (also the payload of ``sale.sale.completed``, whose other keys are ignored), with the recipient the sale took, read as any other (name: the sale's by default). A tax ID that does not check is kept with its refusal (``tax_id_refusal``): only the operation knows whether the sale is a ticket, which goes without it, or an invoice, which is refused under that field. */
export interface FromSaleIn {
  /** Recipient's name or company name. Leave it out for the one on their card; empty = none, which only a ticket (F2) takes: a full invoice (F1, F3) needs it. */
  customer_name?: string | null;
  /** Recipient's country, ISO 3166-1 alpha-2; empty or ES = Spain. Leave it out for the one on their card. */
  customer_country?: string | null;
  /** Kind of document of a foreign recipient (AEAT IDType): 02 EU VAT number, 03 passport, 04 tax ID of their country, 05 residence certificate, 06 other document, 07 not registered; empty = a Spanish NIF. */
  customer_id_type?: '' | '02' | '03' | '04' | '05' | '06' | '07';
  /** Recipient's tax ID: a Spanish NIF, NIE or CIF (checked), or the foreign document's number. Leave it out for the one on their card; empty = none, which only a ticket (F2) takes: a full invoice (F1, F3) needs it. */
  customer_tax_id?: string | null;
  /** Recipient's address, in one line. Leave it out for the one on their card; empty = none, which only a ticket (F2) takes: a full invoice (F1, F3) needs it. */
  customer_address?: string | null;
  /** Id of the sale. */
  sale_id?: string | null;
  /** Number of the sale as printed on its ticket, such as 20261014-0003. Either this or sale_id. */
  sale?: string | null;
}

/** A voided sale (also the payload of ``sale.sale.voided``, whose other keys are ignored). */
export interface FromVoidIn {
  /** Id of the voided sale. */
  sale_id: string;
}

export interface GapOut {
  series_code: string;
  year: number;
  after_sequence: number;
  missing_from: number;
  next_recorded: number;
  missing_count: number;
}

export interface GapsIn {
  /** Rows per page, 1 to 100. */
  limit?: number;
  /** Rows to skip. */
  offset?: number;
  /** Only this series code. */
  code?: string | null;
  /** Only this year. */
  year?: number | null;
}

/** A manual invoice: VAT on top of each price, closed once per rate. */
export interface InvoiceCreateIn {
  /** How this invoice is paid, as its customer reads it («Bank transfer»). Left out, the business's payment details say it; empty, the invoice says none. */
  payment_method?: string | null;
  /** IBAN of the account this invoice is paid to. Left out, the business's; empty, the invoice says none. */
  payment_iban?: string | null;
  /** Recipient's name or company name. Leave it out for the one on their card; empty = none, which only a ticket (F2) takes: a full invoice (F1, F3) needs it. */
  customer_name?: string | null;
  /** Recipient's country, ISO 3166-1 alpha-2; empty or ES = Spain. Leave it out for the one on their card. */
  customer_country?: string | null;
  /** Kind of document of a foreign recipient (AEAT IDType): 02 EU VAT number, 03 passport, 04 tax ID of their country, 05 residence certificate, 06 other document, 07 not registered; empty = a Spanish NIF. */
  customer_id_type?: '' | '02' | '03' | '04' | '05' | '06' | '07';
  /** Recipient's tax ID: a Spanish NIF, NIE or CIF (checked), or the foreign document's number. Leave it out for the one on their card; empty = none, which only a ticket (F2) takes: a full invoice (F1, F3) needs it. */
  customer_tax_id?: string | null;
  /** Recipient's address, in one line. Leave it out for the one on their card; empty = none, which only a ticket (F2) takes: a full invoice (F1, F3) needs it. */
  customer_address?: string | null;
  /** Id of a customer card of the Customers app: fills in the recipient's data that is left out. */
  customer_id?: string | null;
  /** A customer card by its name (or a part of it), phone or email (for voice); same as customer_id. */
  customer?: string | null;
  /** Id of the series to number it in (F1 or F2, active). */
  series_id?: string | null;
  /** Code of the series of its year instead of its id (FACT for invoices, TICKET for tickets). Without series, the default one, also when its new year is not open yet, else FACT. */
  series_code?: string | null;
  /** The invoice's date (YYYY-MM-DD): leave it out for today. Never a future day, nor one before the last invoice of its series. */
  issue_date?: string | null;
  /** The day it has to be paid by (YYYY-MM-DD), if it says one: never before its date. */
  due_date?: string | null;
  /** IRPF the customer withholds, % of the taxable base, if any: 15, 7, 1 or 19. It only takes from what is collected. Never on a ticket. */
  withholding_rate?: 15 | 7 | 1 | 19 | null;
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** The customer's contact person it is addressed to, printed under the customer's name. */
  customer_contact?: string;
  /** Id of the template (from invoice.template.list). It shows its logo and colour and starts with its free blocks and footer note unless it sends its own. Leave it out for the template used for new documents. */
  template_id?: string | null;
  /** Free notes printed on the invoice; leave it out for its template's footer note. */
  notes?: string | null;
  /** The rows, 1 to 100, at least one an item. */
  lines: ManualLineIn[];
  /** Free blocks in their order: text, or annex (a text on a new page), each a title and plain text. One block of kind lines marks the place of the lines and the totals; without it, the blocks are printed after the totals. Leave it out for its template's. */
  blocks?: BlockIn[] | null;
}

export interface InvoiceEmailOut {
  id: string;
  /** The address it goes to; empty once the customer's personal data was erased. */
  to: string | null;
  /** queued and sending: on its way; sent: the mail server took it; failed. */
  status: 'queued' | 'sending' | 'sent' | 'failed';
  requested_at: string;
  /** When the mail server took it; none until then. */
  sent_at: string | null;
  /** Why it was not sent, in the reader's language; empty otherwise. */
  reason: string;
  /** Whether a copy of the PDF it carried is kept, to download as it went out. */
  copied: boolean;
  /** Why the PDF it carried has no copy although it was sent, in the reader's language; empty otherwise. */
  copy_error: string;
}

/** The invoices to put in the file: the list's search and filters. */
export interface InvoiceExportIn {
  /** Free text to search. Number, customer's name or tax ID. */
  search?: string | null;
  /** Only those in this status: issued (not paid yet, overdue or not), paid or cancelled; pending: still to be collected (issued and not paid, without rectifying invoices, tickets replaced by a full invoice or what erplora.com already collected); or overdue: still to be collected once their due date has passed. */
  status?: 'issued' | 'paid' | 'cancelled' | 'pending' | 'overdue' | null;
  /** Only this type: F1, F2, F3 or R1–R5. */
  invoice_type?: 'F1' | 'F2' | 'F3' | 'R1' | 'R2' | 'R3' | 'R4' | 'R5' | null;
  /** Only this series code. */
  series_code?: string | null;
  /** Only those born so: sale, manual, substitution, rectification, refund or void. */
  source_type?: 'sale' | 'manual' | 'substitution' | 'rectification' | 'refund' | 'void' | null;
  /** Only those of this customer card. */
  customer_id?: string | null;
  /** Issued on this day or later (YYYY-MM-DD). */
  issue_date_from?: string | null;
  /** Issued on this day or earlier (YYYY-MM-DD). */
  issue_date_to?: string | null;
  /** Total of at least this many cents. */
  total_amount_from?: number | null;
  /** Total of at most this many cents. */
  total_amount_to?: number | null;
  /** Adds up as the income report: a full invoice that replaced a ticket never counts, even when its ticket was issued outside the dates asked. By default it adds up as the invoice list. */
  as_income?: boolean;
}

export interface InvoiceExportOut {
  /** The file's name. */
  filename: string;
  /** The file's type, an Excel workbook. */
  content_type: string;
  /** How many invoices it holds. */
  invoices: number;
  /** The workbook, in base64: a row per invoice and tax rate. */
  content_base64: string;
}

/** The invoice list's search and filters; the export takes the same. */
export interface InvoiceFiltersIn {
  /** Free text to search. Number, customer's name or tax ID. */
  search?: string | null;
  /** Only those in this status: issued (not paid yet, overdue or not), paid or cancelled; pending: still to be collected (issued and not paid, without rectifying invoices, tickets replaced by a full invoice or what erplora.com already collected); or overdue: still to be collected once their due date has passed. */
  status?: 'issued' | 'paid' | 'cancelled' | 'pending' | 'overdue' | null;
  /** Only this type: F1, F2, F3 or R1–R5. */
  invoice_type?: 'F1' | 'F2' | 'F3' | 'R1' | 'R2' | 'R3' | 'R4' | 'R5' | null;
  /** Only this series code. */
  series_code?: string | null;
  /** Only those born so: sale, manual, substitution, rectification, refund or void. */
  source_type?: 'sale' | 'manual' | 'substitution' | 'rectification' | 'refund' | 'void' | null;
  /** Only those of this customer card. */
  customer_id?: string | null;
  /** Issued on this day or later (YYYY-MM-DD). */
  issue_date_from?: string | null;
  /** Issued on this day or earlier (YYYY-MM-DD). */
  issue_date_to?: string | null;
  /** Total of at least this many cents. */
  total_amount_from?: number | null;
  /** Total of at most this many cents. */
  total_amount_to?: number | null;
}

/** One invoice with its lines, breakdown and links. */
export interface InvoiceGetIn {
  /** Id of the invoice (from a list or a lookup). */
  invoice_id?: string | null;
  /** Number of the invoice as printed, such as FACT-2026-000012. Either this or invoice_id. */
  number?: string | null;
}

export interface InvoiceLineOut {
  position: number;
  kind: 'item' | 'section' | 'note';
  description: string;
  quantity: string;
  tax_rate: string;
  tax_category_key: string;
  base_amount: number;
  tax_amount: number;
  total_amount: number;
  /** A section's subtotal in cents: its items' bases. */
  subtotal: number | null;
  product_id: string | null;
  service_id: string | null;
  id: string;
  /** The unit its quantity is counted in and its price is for («kg»); empty for a count of units. */
  unit: '' | 'kg' | 'g' | 't' | 'l' | 'ml' | 'min' | 'h';
  /** Unit price WITHOUT VAT and before any discount, in cents with two decimals. */
  unit_price: string;
  /** Discount of the line WITHOUT VAT, in cents, with the line's sign (0 = none). */
  discount_amount: number;
  surcharge_rate: string;
}

export interface InvoiceLinkOut {
  id: string;
  number: string;
  invoice_type: 'F1' | 'F2' | 'F3' | 'R1' | 'R2' | 'R3' | 'R4' | 'R5';
  status: 'issued' | 'paid' | 'cancelled';
  issue_date: string;
  total_amount: number;
  /** Whether whoever asks may open it; if not, only its number is shown. */
  can_open: boolean;
}

/** The invoices, newest first unless sorted otherwise. */
export interface InvoiceListIn {
  /** Rows per page, 1 to 100. */
  limit?: number;
  /** Rows to skip. */
  offset?: number;
  /** Free text to search. Number, customer's name or tax ID. */
  search?: string | null;
  /** Only those in this status: issued (not paid yet, overdue or not), paid or cancelled; pending: still to be collected (issued and not paid, without rectifying invoices, tickets replaced by a full invoice or what erplora.com already collected); or overdue: still to be collected once their due date has passed. */
  status?: 'issued' | 'paid' | 'cancelled' | 'pending' | 'overdue' | null;
  /** Only this type: F1, F2, F3 or R1–R5. */
  invoice_type?: 'F1' | 'F2' | 'F3' | 'R1' | 'R2' | 'R3' | 'R4' | 'R5' | null;
  /** Only this series code. */
  series_code?: string | null;
  /** Only those born so: sale, manual, substitution, rectification, refund or void. */
  source_type?: 'sale' | 'manual' | 'substitution' | 'rectification' | 'refund' | 'void' | null;
  /** Only those of this customer card. */
  customer_id?: string | null;
  /** Issued on this day or later (YYYY-MM-DD). */
  issue_date_from?: string | null;
  /** Issued on this day or earlier (YYYY-MM-DD). */
  issue_date_to?: string | null;
  /** Total of at least this many cents. */
  total_amount_from?: number | null;
  /** Total of at most this many cents. */
  total_amount_to?: number | null;
  /** Column to sort by. */
  sort?: 'issued_at' | 'issue_date' | 'number' | 'customer_name' | 'total_amount' | 'status' | 'invoice_type' | 'series_code';
  /** Sort direction: asc or desc. */
  dir?: 'asc' | 'desc';
}

export interface InvoiceOut {
  /** How it is paid, as the customer reads it; empty when it says none. */
  payment_method: string;
  /** IBAN it is paid to, in groups of four; empty when it says none. */
  payment_iban: string;
  /** IRPF withheld, % of the base; none if nothing is withheld. */
  withholding_rate: string | null;
  /** IRPF withheld, cents, with the document's sign: it takes from what is collected, never from the total. */
  withholding_amount: number;
  /** What is collected: the total without what is withheld, cents. */
  payable_amount: number;
  issuer_name: string;
  /** The issuer's tax ID as kept: the one VeriFactu declares and the QR carries. */
  issuer_tax_id: string;
  /** The issuer's tax ID as the document prints it: its EU VAT number (ESB27593136) while it is registered for intra-EU operations (ROI), its tax ID as kept otherwise. */
  issuer_vat_number: string;
  issuer_address: string;
  issuer_country: string;
  base_amount: number;
  tax_amount: number;
  total_amount: number;
  currency: string;
  /** The decimals of its currency (2 in EUR, 0 in JPY): its amounts' minor unit. */
  currency_decimals: number;
  id: string;
  number: string;
  invoice_type: 'F1' | 'F2' | 'F3' | 'R1' | 'R2' | 'R3' | 'R4' | 'R5';
  series_code: string;
  year: number;
  issue_date: string;
  /** The day it has to be paid by; none if it does not say one. */
  due_date: string | null;
  issued_at: string;
  customer_name: string;
  customer_tax_id: string;
  status: 'issued' | 'paid' | 'cancelled';
  source_type: 'sale' | 'manual' | 'substitution' | 'rectification' | 'refund' | 'void' | 'platform';
  rectifies_id: string | null;
  rectifies_number: string;
  /** A ticket replaced by a full invoice (F3). */
  substituted: boolean;
  /** Issued and not paid, and its due date has passed. */
  overdue: boolean;
  /** Its status as the list shows it: overdue when it is, else status. */
  shown_status: 'issued' | 'paid' | 'cancelled' | 'overdue';
  can_mark_paid: boolean;
  can_rectify: boolean;
  can_substitute: boolean;
  series_id: string;
  sequence: number;
  operation_date: string;
  customer_id: string | null;
  customer_address: string;
  customer_country: string;
  customer_id_type: string;
  description: string;
  customer_contact: string;
  notes: string;
  tax_breakdown: BreakdownOut[];
  rectification_kind: string;
  sale_id: string | null;
  sale_number: string;
  refund_id: string | null;
  rectifies: InvoiceLinkOut | null;
  substitutes: InvoiceLinkOut | null;
  substituted_by: InvoiceLinkOut | null;
  rectifications: InvoiceLinkOut[];
  /** The quote it was made from; none for any other invoice. */
  quote: DocumentLinkOut | null;
  /** The template whose logo and colour it shows; none: the business's logo and the usual colour. */
  template: TemplateLinkOut | null;
  /** What is left of it after its rectifications, cents. */
  remaining: number;
  paid_at: string | null;
  created_by: string;
  /** No person did it (created_by): the platform (the system, an automation, a recovery). */
  by_platform: boolean;
  lines: InvoiceLineOut[];
  blocks: BlockOut[];
  /** What VeriFactu did with the document just issued, in the same transaction: sealed (its registration record is sealed), unavailable (VeriFactu is not in this business) or pending (it refused now; its reaction to invoice.invoice.issued seals it later). Only in the answer of the operation that issued it. */
  verifactu_status: 'sealed' | 'unavailable' | 'pending' | null;
}

/** The PDF of an invoice. */
export interface InvoicePdfOut {
  /** The file's name: the document's number. */
  filename: string;
  /** The file's type, a PDF. */
  content_type: string;
  /** The PDF, in base64. */
  content_base64: string;
}

export interface InvoiceRowOut {
  base_amount: number;
  tax_amount: number;
  total_amount: number;
  currency: string;
  /** The decimals of its currency (2 in EUR, 0 in JPY): its amounts' minor unit. */
  currency_decimals: number;
  id: string;
  number: string;
  invoice_type: 'F1' | 'F2' | 'F3' | 'R1' | 'R2' | 'R3' | 'R4' | 'R5';
  series_code: string;
  year: number;
  issue_date: string;
  /** The day it has to be paid by; none if it does not say one. */
  due_date: string | null;
  issued_at: string;
  customer_name: string;
  customer_tax_id: string;
  status: 'issued' | 'paid' | 'cancelled';
  source_type: 'sale' | 'manual' | 'substitution' | 'rectification' | 'refund' | 'void' | 'platform';
  rectifies_id: string | null;
  rectifies_number: string;
  /** A ticket replaced by a full invoice (F3). */
  substituted: boolean;
  /** Issued and not paid, and its due date has passed. */
  overdue: boolean;
  /** Its status as the list shows it: overdue when it is, else status. */
  shown_status: 'issued' | 'paid' | 'cancelled' | 'overdue';
  can_mark_paid: boolean;
  can_rectify: boolean;
  can_substitute: boolean;
}

export interface InvoiceTotalsOut {
  /** What the documents add up to, tax included, in cents. */
  invoiced_amount: number;
  /** How many documents are added up. */
  invoiced_count: number;
  /** What is still to be collected of them, in cents. */
  pending_amount: number;
  /** How many of them are still to be collected. */
  pending_count: number;
  /** Of what is still to be collected, what is past its due date, in cents. */
  overdue_amount: number;
  /** How many of them are past their due date. */
  overdue_count: number;
}

export interface IssueOut {
  /** A document was issued now. */
  issued: boolean;
  /** The same request had issued it before: nothing new. */
  already: boolean;
  /** What VeriFactu did with the document just issued, in the same transaction: sealed (its registration record is sealed), unavailable (VeriFactu is not in this business) or pending (it refused now; its reaction to invoice.invoice.issued seals it later). None when nothing was issued now. */
  verifactu_status: 'sealed' | 'unavailable' | 'pending' | null;
  /** The document; none when there is nothing to issue. */
  invoice: InvoiceOut | null;
}

export interface IssuerIn {
  /** The business is registered for intra-EU operations (ROI): every document issued from now on prints its EU VAT number (ESB12345674); VeriFactu keeps the tax ID without the prefix. */
  intra_eu_operator?: boolean;
  /** Legal name of the business. */
  legal_name: string;
  /** Country of the business, ISO 3166-1 alpha-2; default ES. */
  country?: 'AD' | 'AE' | 'AF' | 'AG' | 'AI' | 'AL' | 'AM' | 'AO' | 'AQ' | 'AR' | 'AS' | 'AT' | 'AU' | 'AW' | 'AX' | 'AZ' | 'BA' | 'BB' | 'BD' | 'BE' | 'BF' | 'BG' | 'BH' | 'BI' | 'BJ' | 'BL' | 'BM' | 'BN' | 'BO' | 'BQ' | 'BR' | 'BS' | 'BT' | 'BV' | 'BW' | 'BY' | 'BZ' | 'CA' | 'CC' | 'CD' | 'CF' | 'CG' | 'CH' | 'CI' | 'CK' | 'CL' | 'CM' | 'CN' | 'CO' | 'CR' | 'CU' | 'CV' | 'CW' | 'CX' | 'CY' | 'CZ' | 'DE' | 'DJ' | 'DK' | 'DM' | 'DO' | 'DZ' | 'EC' | 'EE' | 'EG' | 'EH' | 'ER' | 'ES' | 'ET' | 'FI' | 'FJ' | 'FK' | 'FM' | 'FO' | 'FR' | 'GA' | 'GB' | 'GD' | 'GE' | 'GF' | 'GG' | 'GH' | 'GI' | 'GL' | 'GM' | 'GN' | 'GP' | 'GQ' | 'GR' | 'GS' | 'GT' | 'GU' | 'GW' | 'GY' | 'HK' | 'HM' | 'HN' | 'HR' | 'HT' | 'HU' | 'ID' | 'IE' | 'IL' | 'IM' | 'IN' | 'IO' | 'IQ' | 'IR' | 'IS' | 'IT' | 'JE' | 'JM' | 'JO' | 'JP' | 'KE' | 'KG' | 'KH' | 'KI' | 'KM' | 'KN' | 'KP' | 'KR' | 'KW' | 'KY' | 'KZ' | 'LA' | 'LB' | 'LC' | 'LI' | 'LK' | 'LR' | 'LS' | 'LT' | 'LU' | 'LV' | 'LY' | 'MA' | 'MC' | 'MD' | 'ME' | 'MF' | 'MG' | 'MH' | 'MK' | 'ML' | 'MM' | 'MN' | 'MO' | 'MP' | 'MQ' | 'MR' | 'MS' | 'MT' | 'MU' | 'MV' | 'MW' | 'MX' | 'MY' | 'MZ' | 'NA' | 'NC' | 'NE' | 'NF' | 'NG' | 'NI' | 'NL' | 'NO' | 'NP' | 'NR' | 'NU' | 'NZ' | 'OM' | 'PA' | 'PE' | 'PF' | 'PG' | 'PH' | 'PK' | 'PL' | 'PM' | 'PN' | 'PR' | 'PS' | 'PT' | 'PW' | 'PY' | 'QA' | 'RE' | 'RO' | 'RS' | 'RU' | 'RW' | 'SA' | 'SB' | 'SC' | 'SD' | 'SE' | 'SG' | 'SH' | 'SI' | 'SJ' | 'SK' | 'SL' | 'SM' | 'SN' | 'SO' | 'SR' | 'SS' | 'ST' | 'SV' | 'SX' | 'SY' | 'SZ' | 'TC' | 'TD' | 'TF' | 'TG' | 'TH' | 'TJ' | 'TK' | 'TL' | 'TM' | 'TN' | 'TO' | 'TR' | 'TT' | 'TV' | 'TW' | 'TZ' | 'UA' | 'UG' | 'UM' | 'US' | 'UY' | 'UZ' | 'VA' | 'VC' | 'VE' | 'VG' | 'VI' | 'VN' | 'VU' | 'WF' | 'WS' | 'YE' | 'YT' | 'ZA' | 'ZM' | 'ZW';
  /** Tax ID of the business (a Spanish NIF or CIF, checked). */
  tax_id: string;
  /** Street and number. */
  address: string;
  /** Postal code. */
  postal_code?: string;
  /** City. */
  city?: string;
  /** Province. */
  province?: string;
}

export interface IssuerOut {
  /** How it is paid, as the customer reads it; empty when it says none. */
  payment_method: string;
  /** IBAN it is paid to, in groups of four; empty when it says none. */
  payment_iban: string;
  /** The business is registered for intra-EU operations (ROI). */
  intra_eu_operator: boolean;
  /** The tax ID as the documents print it: the EU VAT number (ESB12345674) while registered for intra-EU operations, the tax ID as kept otherwise. */
  vat_number: string;
  configured: boolean;
  legal_name: string;
  tax_id: string;
  address: string;
  postal_code: string;
  city: string;
  province: string;
  country: string;
  address_line: string;
  source: 'manual' | 'saas';
  synced_version: number | null;
  synced_at: string | null;
  updated_at: string | null;
}

/** The tax a typed rate is declared with is the business territory's, which Taxes publishes (``tax.settings.get``'s ``tax_kind``): this operation does not repeat it. */
export interface LineDefaultsOut {
  /** The territory's general rate, %, from its own rule in Taxes; none when the territory has no rule of that tax. */
  tax_rate: string | null;
}

export interface ManualLineIn {
  /** item (the default), section (a title that groups the items under it, with their subtotal) or note (a line of text). A section or a note carries only its description. */
  kind?: 'item' | 'section' | 'note';
  /** What is invoiced. */
  description: string;
  /** Quantity, up to three decimals. */
  quantity?: number | string | null;
  /** The unit its quantity is counted in and its price is for («kg»); empty for a count of units. */
  unit?: '' | 'kg' | 'g' | 't' | 'l' | 'ml' | 'min' | 'h';
  /** Unit price WITHOUT VAT, in cents. */
  unit_price?: number | null;
  /** Tax category of the Taxes app (key, name or alias): its rule today gives the rate and the qualification. Without it, tax_rate is charged as domestic VAT, subject. */
  tax_category_key?: string | null;
  /** VAT % of the line when it has no tax category, such as 21, 10 or 4. */
  tax_rate?: number | string | null;
  /** Product of the Inventory app it refers to, if any. */
  product_id?: string | null;
  /** Service of the Services app it refers to, if any. */
  service_id?: string | null;
}

/** An issued invoice to mark as paid now. */
export interface MarkPaidIn {
  /** Id of the invoice (from a list or a lookup). */
  invoice_id?: string | null;
  /** Number of the invoice as printed, such as FACT-2026-000012. Either this or invoice_id. */
  number?: string | null;
}

export interface MonthOut {
  /** The month's first day. */
  month: string;
  /** Its revenue without tax, in cents. */
  base: number;
}

export interface NumberingStatusOut {
  fiscal_year: number;
  ordinary_series: number;
  rectifying_series: number;
  default_series: number;
  total_series: number;
  /** This year has an ordinary series and a rectifying one. */
  configured: boolean;
}

export interface Page_AllocationOut_ {
  /** The rows of this page. */
  rows: AllocationOut[];
  /** Rows that match, in every page. */
  total: number;
  /** Rows per page asked. */
  limit: number;
  /** Rows skipped. */
  offset: number;
}

export interface Page_GapOut_ {
  /** The rows of this page. */
  rows: GapOut[];
  /** Rows that match, in every page. */
  total: number;
  /** Rows per page asked. */
  limit: number;
  /** Rows skipped. */
  offset: number;
}

export interface Page_InvoiceRowOut_ {
  /** The rows of this page. */
  rows: InvoiceRowOut[];
  /** Rows that match, in every page. */
  total: number;
  /** Rows per page asked. */
  limit: number;
  /** Rows skipped. */
  offset: number;
}

export interface Page_QuoteRowOut_ {
  /** The rows of this page. */
  rows: QuoteRowOut[];
  /** Rows that match, in every page. */
  total: number;
  /** Rows per page asked. */
  limit: number;
  /** Rows skipped. */
  offset: number;
}

export interface Page_SeriesOut_ {
  /** The rows of this page. */
  rows: SeriesOut[];
  /** Rows that match, in every page. */
  total: number;
  /** Rows per page asked. */
  limit: number;
  /** Rows skipped. */
  offset: number;
}

/** The page Printing queued for the system printer; one no printer takes is not printed (``invoice.no_printer``). */
export interface PaperOut {
  /** Its job in the printing queue. */
  job_id: string;
  /** The printer it went to. */
  printer: string;
  /** True: queued, but nothing has come out yet, as no device that prints that printer is on now (none is set up in Printing › Devices, or the ones there gave no news in the last 90 s): it waits in the queue and prints once one is. */
  waits_for_device: boolean;
}

/** The business's payment details: only what is sent changes. */
export interface PaymentDetailsIn {
  /** How a manual invoice is paid, as its customer reads it («Bank transfer»). Empty removes it; left out, it stays as it is. */
  payment_method?: string | null;
  /** IBAN of the account a manual invoice is paid to (its length and check digits are checked). Empty removes it; left out, it stays as it is. */
  payment_iban?: string | null;
}

export interface PreviewLineOut {
  description: string;
  /** Negative: the quantity carries the sign, the price does not. */
  quantity: string;
  /** Its rate, %. */
  tax_rate: string;
  /** Its base, in cents (negative). */
  base_amount: number;
  /** Its total with tax, in cents (negative). */
  total_amount: number;
}

export interface PreviousOut {
  /** The period before's first day. */
  date_from: string;
  /** The period before's last day. */
  date_to: string;
  /** The day its stretch ends: as far into it as this period has gone. */
  up_to: string;
  /** Its revenue without tax up to that day, in cents. */
  base: number;
  /** The running total without tax at the end of each day, from the period's first day. Its whole period. */
  daily: number[];
}

export interface PublicCodeIn {
  /** The code printed on the ticket (the end of the address that opens its page). */
  code: string;
}

export interface PublicIssueOut {
  /** The full invoice was issued now. */
  issued: boolean;
  /** The ticket already had it: the same one, nothing new. */
  already: boolean;
  invoice: InvoiceOut;
  /** Its VeriFactu QR; none without VeriFactu. */
  record: PublicRecordOut | null;
  /** How its A4 looks. */
  look: PublicLookOut;
}

/** How the A4 of the full invoice looks (INVOICE-F39). */
export interface PublicLookOut {
  /** Its colour (#rrggbb). */
  color: string;
  /** Its logo, a data: image; empty without one. */
  logo: string;
}

/** VeriFactu's QR of the full invoice, for its A4 (INVOICE-F18). */
export interface PublicRecordOut {
  qr_svg: string;
  qr_url: string;
}

/** The ticket's code and the recipient of its full invoice (name, tax ID and address are required). */
export interface PublicSubstituteIn {
  /** Recipient's name or company name. Leave it out for the one on their card; empty = none, which only a ticket (F2) takes: a full invoice (F1, F3) needs it. */
  customer_name?: string | null;
  /** Recipient's country, ISO 3166-1 alpha-2; empty or ES = Spain. Leave it out for the one on their card. */
  customer_country?: string | null;
  /** Kind of document of a foreign recipient (AEAT IDType): 02 EU VAT number, 03 passport, 04 tax ID of their country, 05 residence certificate, 06 other document, 07 not registered; empty = a Spanish NIF. */
  customer_id_type?: '' | '02' | '03' | '04' | '05' | '06' | '07';
  /** Recipient's tax ID: a Spanish NIF, NIE or CIF (checked), or the foreign document's number. Leave it out for the one on their card; empty = none, which only a ticket (F2) takes: a full invoice (F1, F3) needs it. */
  customer_tax_id?: string | null;
  /** Recipient's address, in one line. Leave it out for the one on their card; empty = none, which only a ticket (F2) takes: a full invoice (F1, F3) needs it. */
  customer_address?: string | null;
  /** The code printed on the ticket (the end of the address that opens its page). */
  code: string;
}

export interface PublicTicketOut {
  ticket: PublicTicketSummaryOut;
  /** The full invoice that replaces it; none until it is asked for. */
  invoice: InvoiceOut | null;
  /** Its VeriFactu QR; none without VeriFactu or a full invoice. */
  record: PublicRecordOut | null;
  /** How its A4 looks; none without a full invoice. */
  look: PublicLookOut | null;
}

export interface PublicTicketSummaryOut {
  number: string;
  issue_date: string;
  total_amount: number;
  currency: string;
  issuer_name: string;
}

/** An accepted or partially invoiced quote and what its invoice says: what is left out is the quote's (the rows, what is left to invoice of it). */
export interface QuoteConvertIn {
  /** How this invoice is paid, as its customer reads it («Bank transfer»). Left out, the business's payment details say it; empty, the invoice says none. */
  payment_method?: string | null;
  /** IBAN of the account this invoice is paid to. Left out, the business's; empty, the invoice says none. */
  payment_iban?: string | null;
  /** Recipient's name or company name. Leave it out for the one on their card; empty = none, which only a ticket (F2) takes: a full invoice (F1, F3) needs it. */
  customer_name?: string | null;
  /** Recipient's country, ISO 3166-1 alpha-2; empty or ES = Spain. Leave it out for the one on their card. */
  customer_country?: string | null;
  /** Kind of document of a foreign recipient (AEAT IDType): 02 EU VAT number, 03 passport, 04 tax ID of their country, 05 residence certificate, 06 other document, 07 not registered; empty = a Spanish NIF. */
  customer_id_type?: '' | '02' | '03' | '04' | '05' | '06' | '07';
  /** Recipient's tax ID: a Spanish NIF, NIE or CIF (checked), or the foreign document's number. Leave it out for the one on their card; empty = none, which only a ticket (F2) takes: a full invoice (F1, F3) needs it. */
  customer_tax_id?: string | null;
  /** Recipient's address, in one line. Leave it out for the one on their card; empty = none, which only a ticket (F2) takes: a full invoice (F1, F3) needs it. */
  customer_address?: string | null;
  /** Id of a customer card of the Customers app: fills in the recipient's data that is left out. An empty text issues it without any card, to the customer written (the quote's name if none is sent); leave it out to issue it to the quote's card. */
  customer_id?: string | '' | null;
  /** A customer card by its name (or a part of it), phone or email (for voice); same as customer_id. */
  customer?: string | null;
  /** Id of the series to number it in (F1 or F2, active). */
  series_id?: string | null;
  /** Code of the series of its year instead of its id (FACT for invoices, TICKET for tickets). Without series, the default one, also when its new year is not open yet, else FACT. */
  series_code?: string | null;
  /** The invoice's date (YYYY-MM-DD): leave it out for today. Never a future day, nor one before the last invoice of its series. */
  issue_date?: string | null;
  /** The day it has to be paid by (YYYY-MM-DD), if it says one: never before its date. */
  due_date?: string | null;
  /** IRPF the customer withholds, % of the taxable base, if any: 15, 7, 1 or 19. It only takes from what is collected. Never on a ticket. */
  withholding_rate?: 15 | 7 | 1 | 19 | null;
  /** Id of the quote. */
  quote_id?: string | null;
  /** Number of the quote as printed, such as PRE-2026-000001. Either this or quote_id. */
  number?: string | null;
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** The free blocks the invoice carries, as the quote's blocks says them; leave it out to carry all of the quote's. */
  blocks?: BlockIn[] | null;
  /** The customer's contact person it is addressed to, printed under the customer's name. Leave it out for the quote's; empty, none. */
  customer_contact?: string | null;
  /** Free notes printed on the invoice; leave it out for the quote's, empty for none. */
  notes?: string | null;
  /** The invoice's rows, 1 to 100, at least one an item, each item that invoices one of the quote's with its quote_position: send them to invoice only part of the quote. Leave it out to invoice what is left: each item with the quantity not invoiced yet, its sections and their notes. */
  lines?: ConvertLineIn[] | null;
}

/** A quote: the customer's name (or their card) and free lines; the tax on top of each price, closed once per rate. */
export interface QuoteCreateIn {
  /** Id of a customer card of the Customers app: fills in the recipient's data that is left out. */
  customer_id?: string | null;
  /** A customer card by its name (or a part of it), phone or email (for voice); same as customer_id. */
  customer?: string | null;
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** Customer's name or company name; without it, the card's. */
  customer_name?: string;
  /** The quote's date (YYYY-MM-DD): leave it out for today. */
  date?: string | null;
  /** Last day it is valid (YYYY-MM-DD), never before its date: leave it out for 30 days after its date. */
  valid_until?: string | null;
  /** The customer's contact person it is addressed to, printed under the customer's name. */
  customer_contact?: string;
  /** Id of the template (from invoice.template.list). It shows its logo and colour and starts with its free blocks and footer note unless it sends its own. Leave it out for the template used for new documents. */
  template_id?: string | null;
  /** Free notes printed on the quote; leave it out for its template's footer note. */
  notes?: string | null;
  /** The rows, 1 to 100, at least one an item. */
  lines: QuoteLineIn[];
  /** Free blocks in their order: text, or annex (a text on a new page), each a title and plain text. One block of kind lines marks the place of the lines and the totals; without it, the blocks are printed after the totals. Leave it out for its template's. */
  blocks?: BlockIn[] | null;
}

/** A draft or pending quote the customer answered, or a draft sent to them. */
export interface QuoteDecisionIn {
  /** Id of the quote. */
  quote_id?: string | null;
  /** Number of the quote as printed, such as PRE-2026-000001. Either this or quote_id. */
  number?: string | null;
}

/** The copy of the PDF one email of a quote carried. */
export interface QuoteEmailCopyIn {
  /** Id of the quote. */
  quote_id?: string | null;
  /** Number of the quote as printed, such as PRE-2026-000001. Either this or quote_id. */
  number?: string | null;
  /** Id of the email, one of those its list gives; only one it says copied has a copy. */
  email_id: string;
}

/** The emails of a quote. */
export interface QuoteEmailListIn {
  /** Id of the quote. */
  quote_id?: string | null;
  /** Number of the quote as printed, such as PRE-2026-000001. Either this or quote_id. */
  number?: string | null;
}

export interface QuoteLineIn {
  /** item (the default), section (a title that groups the items under it, with their subtotal) or note (a line of text). A section or a note carries only its description. */
  kind?: 'item' | 'section' | 'note';
  /** What is quoted. */
  description: string;
  /** Quantity, up to three decimals. */
  quantity?: number | string | null;
  /** Unit price WITHOUT tax, in cents. */
  unit_price?: number | null;
  /** Tax category of the Taxes app (key, name or alias): its rule today gives the rate and the qualification. Without it, tax_rate is charged as domestic VAT, subject. */
  tax_category_key?: string | null;
  /** Tax % of the line when it has no tax category, of the business's territory (VAT, IGIC or IPSI), such as 21, 10 or 4. */
  tax_rate?: number | string | null;
  /** Product of the Inventory app it refers to, if any. */
  product_id?: string | null;
  /** Service of the Services app it refers to, if any. */
  service_id?: string | null;
}

export interface QuoteLineOut {
  position: number;
  kind: 'item' | 'section' | 'note';
  description: string;
  quantity: string;
  tax_rate: string;
  tax_category_key: string;
  base_amount: number;
  tax_amount: number;
  total_amount: number;
  /** A section's subtotal in cents: its items' bases. */
  subtotal: number | null;
  product_id: string | null;
  service_id: string | null;
  /** Unit price WITHOUT tax, in cents with two decimals. */
  unit_price: string;
  /** How much of an item its invoices took; 0 on a section or a note. */
  invoiced_quantity: string;
  /** The VAT rate an invoice issued today gives the item: the rule its tax category has today, which differs from tax_rate when the rule changed since the quote; none for a rate typed by hand, a section, a note or a category without a rule today. */
  invoice_tax_rate: string | null;
}

/** The quotes, newest first unless sorted otherwise. */
export interface QuoteListIn {
  /** Rows per page, 1 to 100. */
  limit?: number;
  /** Rows to skip. */
  offset?: number;
  /** Free text to search. Number or customer's name. */
  search?: string | null;
  /** Only those in this status: draft (not sent yet), pending (expired or not), accepted, rejected or invoiced; or expired: pending once their validity has passed. */
  status?: 'draft' | 'pending' | 'accepted' | 'rejected' | 'partially_invoiced' | 'invoiced' | 'expired' | null;
  /** Only those of this customer card. */
  customer_id?: string | null;
  /** Dated this day or later (YYYY-MM-DD). */
  date_from?: string | null;
  /** Dated this day or earlier (YYYY-MM-DD). */
  date_to?: string | null;
  /** Column to sort by. */
  sort?: 'date' | 'number' | 'customer_name' | 'valid_until' | 'total_amount' | 'status';
  /** Sort direction: asc or desc. */
  dir?: 'asc' | 'desc';
}

/** Only what is sent changes; it numbers the quotes made from now on. */
export interface QuoteNumberingIn {
  /** What every number starts with, such as PRE or OF. */
  prefix?: string | null;
  /** The number's format, as an invoice series': with {year} and {seq} (or {seq:01d}…{seq:09d}), and {prefix}; empty for {prefix}-{year}-{seq:06d}. */
  format?: string | null;
}

export interface QuoteNumberingOut {
  /** The year it numbers: this one. */
  year: number;
  prefix: string;
  /** Empty: {prefix}-{year}-{seq:06d}. */
  format: string;
  /** The number the next quote of this year will carry. */
  next_number: string;
}

/** What «Quote numbering» has typed, for the number the next quote would carry before it is saved. */
export interface QuoteNumberingPreviewIn {
  /** The prefix typed. */
  prefix: string;
  /** The format typed; empty for {prefix}-{year}-{seq:06d}. */
  format?: string;
}

export interface QuoteOut {
  base_amount: number;
  tax_amount: number;
  total_amount: number;
  currency: string;
  /** The decimals of its currency (2 in EUR, 0 in JPY): its amounts' minor unit. */
  currency_decimals: number;
  id: string;
  number: string;
  /** draft, pending, accepted, rejected, partially_invoiced or invoiced. */
  status: 'draft' | 'pending' | 'accepted' | 'rejected' | 'partially_invoiced' | 'invoiced';
  /** Pending and its validity has passed. */
  expired: boolean;
  /** Its status as the list shows it: expired when it is, else status. */
  shown_status: 'draft' | 'pending' | 'accepted' | 'rejected' | 'partially_invoiced' | 'invoiced' | 'expired';
  date: string;
  valid_until: string;
  customer_id: string | null;
  customer_name: string;
  customer_contact: string;
  notes: string;
  lines: QuoteLineOut[];
  blocks: BlockOut[];
  /** When it was accepted or rejected. */
  decided_at: string | null;
  /** Who accepted or rejected it. */
  decided_by: string;
  /** No person did it (decided_by): the platform (the system, an automation, a recovery). */
  decided_by_platform: boolean;
  created_at: string;
  created_by: string;
  /** No person did it (created_by): the platform (the system, an automation, a recovery). */
  created_by_platform: boolean;
  /** The invoices issued from it, the oldest first. */
  invoices: DocumentLinkOut[];
  /** The template whose logo and colour it shows; none: the business's logo and the usual colour. */
  template: TemplateLinkOut | null;
}

/** The PDF of a quote. */
export interface QuotePdfOut {
  /** The file's name: the document's number. */
  filename: string;
  /** The file's type, a PDF. */
  content_type: string;
  /** The PDF, in base64. */
  content_base64: string;
}

/** A quote, by its id or its number. */
export interface QuoteRefIn {
  /** Id of the quote. */
  quote_id?: string | null;
  /** Number of the quote as printed, such as PRE-2026-000001. Either this or quote_id. */
  number?: string | null;
}

export interface QuoteRowOut {
  base_amount: number;
  tax_amount: number;
  total_amount: number;
  currency: string;
  /** The decimals of its currency (2 in EUR, 0 in JPY): its amounts' minor unit. */
  currency_decimals: number;
  id: string;
  number: string;
  /** draft, pending, accepted, rejected, partially_invoiced or invoiced. */
  status: 'draft' | 'pending' | 'accepted' | 'rejected' | 'partially_invoiced' | 'invoiced';
  /** Pending and its validity has passed. */
  expired: boolean;
  /** Its status as the list shows it: expired when it is, else status. */
  shown_status: 'draft' | 'pending' | 'accepted' | 'rejected' | 'partially_invoiced' | 'invoiced' | 'expired';
  date: string;
  valid_until: string;
  customer_id: string | null;
  customer_name: string;
}

/** What changes of a draft or pending quote: only what is sent. */
export interface QuoteUpdateIn {
  /** Id of a customer card of the Customers app: fills in the recipient's data that is left out. An empty text unlinks the card it has and keeps its name; leave it out to keep it. */
  customer_id?: string | '' | null;
  /** A customer card by its name (or a part of it), phone or email (for voice); same as customer_id. */
  customer?: string | null;
  /** Id of the quote. */
  quote_id?: string | null;
  /** Number of the quote as printed, such as PRE-2026-000001. Either this or quote_id. */
  number?: string | null;
  /** Customer's name or company name. */
  customer_name?: string | null;
  /** The quote's date (YYYY-MM-DD). */
  date?: string | null;
  /** Last day it is valid (YYYY-MM-DD), never before its date. An empty text makes it 30 days after its date; leave it out to keep it. */
  valid_until?: string | '' | null;
  /** The customer's contact person it is addressed to, printed under the customer's name. Empty removes it. */
  customer_contact?: string | null;
  /** Free notes printed on the quote; empty removes them. */
  notes?: string | null;
  /** All its rows, 1 to 100, at least one an item: the rows given replace the ones it had. */
  lines?: QuoteLineIn[] | null;
  /** Free blocks in their order: text, or annex (a text on a new page), each a title and plain text. One block of kind lines marks the place of the lines and the totals; without it, the blocks are printed after the totals. The blocks given replace the ones it had. */
  blocks?: BlockIn[] | null;
  /** Id of the template (from invoice.template.list). The template whose logo and colour it will show; its blocks and texts stay. Leave it out to keep it. */
  template_id?: string | null;
}

export interface RateOut {
  /** The tax rate, a percentage with two decimals. */
  rate: string;
  /** The taxable base at that rate, in cents. */
  base: number;
}

/** One product of Inventory or service of Services a line names, by its id: exactly one. */
export interface RecordRefIn {
  /** A product of Inventory. */
  product_id?: string | null;
  /** A service of Services. */
  service_id?: string | null;
}

/** The invoice to rectify, with the reason and the type the rectification will be sent with. */
export interface RectificationPreviewIn {
  /** Id of the invoice (from a list or a lookup). */
  invoice_id?: string | null;
  /** Number of the invoice as printed, such as FACT-2026-000012. Either this or invoice_id. */
  number?: string | null;
  /** Why it is rectified; printed on the rectifying invoice. */
  reason: string;
  /** R1 error founded in law and art. 80 One, Two and Six LIVA (default), R2 insolvency, R3 bad debts, R4 other causes. A simplified invoice (ticket) is always rectified as R5. */
  rectification_type?: 'R1' | 'R2' | 'R3' | 'R4' | null;
}

/** The rectifying invoice that rectifying would issue now, before it is issued: nothing is written. */
export interface RectificationPreviewOut {
  /** IRPF withheld, % of the base; none if nothing is withheld. */
  withholding_rate: string | null;
  /** IRPF withheld, cents, with the document's sign: it takes from what is collected, never from the total. */
  withholding_amount: number;
  /** What is collected: the total without what is withheld, cents. */
  payable_amount: number;
  /** The invoice it rectifies. */
  original: RectifiedOut;
  /** The rectification's type: R1–R4 for an invoice, R5 for a ticket. */
  invoice_type: 'F1' | 'F2' | 'F3' | 'R1' | 'R2' | 'R3' | 'R4' | 'R5';
  /** Its reason, printed on it. */
  reason: string;
  /** Its series: this year's rectifying one (RECT). */
  series_code: string;
  /** The number it would carry if issued now: the series' next one, NOT reserved — it is taken only when the rectification is issued, so another one issued before takes it. */
  next_number: string;
  /** Its date: today, the day it is issued. */
  issue_date: string;
  /** True: the whole original negated, line by line. False: what is left of it, one line per tax rate. */
  whole: boolean;
  /** Its base, in cents (negative). */
  base_amount: number;
  /** Its tax, in cents (negative). */
  tax_amount: number;
  /** Its total, in cents (negative). */
  total_amount: number;
  currency: string;
  /** The decimals of its currency (2 in EUR): its amounts' minor unit. */
  currency_decimals: number;
  /** Its lines. */
  lines: PreviewLineOut[];
}

export interface RectifiedOut {
  /** The invoice that would be rectified. */
  invoice_id: string;
  /** Its number: name it to rectify exactly this one. */
  number: string;
  /** Its type: F1, F2 ticket or F3. */
  invoice_type: string;
  /** Its issue date. */
  issue_date: string;
  /** Its recipient; empty on a ticket without one. */
  customer_name: string;
  /** Its total, in cents. */
  total_amount: number;
  /** What is left of it before this rectification, in cents (less than its total after a partial rectification by differences). */
  remaining: number;
}

/** A rectification of what is left of an invoice, dated today. */
export interface RectifyIn {
  /** Id of the invoice (from a list or a lookup). */
  invoice_id?: string | null;
  /** Number of the invoice as printed, such as FACT-2026-000012. Either this or invoice_id. */
  number?: string | null;
  /** Why it is rectified; printed on the rectifying invoice. */
  reason: string;
  /** R1 error founded in law and art. 80 One, Two and Six LIVA (default), R2 insolvency, R3 bad debts, R4 other causes. A simplified invoice (ticket) is always rectified as R5. */
  rectification_type?: 'R1' | 'R2' | 'R3' | 'R4' | null;
  /** Leave it out: a rectifying invoice is dated the day it is issued, and any other day is refused. */
  issue_date?: string | null;
}

/** A refund of the Sales app, by its id. */
export interface RefundGetIn {
  /** Id of the refund document of the Sales app. */
  refund_id: string;
}

/** A refund of the Sales app as Invoicing names it: the sale it gives back and what it gave back. */
export interface RefundOut {
  id: string;
  sale_id: string;
  /** Number of the sale it gives back, as printed on its ticket. */
  sale_number: string;
  /** What it gave back, in the minor unit of its currency. */
  total: number;
  /** The sale's currency (ISO 4217). */
  currency: string;
  /** The decimals of its currency (2 in EUR, 0 in JPY): its amounts' minor unit. */
  currency_decimals: number;
  /** Number of its rectifying invoice; empty while none is issued. */
  invoice_number: string;
  /** How it is named outside its sale, in the reader's language: the sale's number and what it gave back (e.g. «20261014-0003 · €5.00»). */
  label: string;
}

export interface RevenueBreakdownOut {
  /** The period, on the business's calendar: this_month, last_month, this_quarter or this_year (this month by default), or a given month as YYYY-MM (2026-10; one said without its year is the latest that has started), quarter as YYYY-Q1 to YYYY-Q4 (2026-Q1), half-year as YYYY-H1 or YYYY-H2 (2026-H2, the second half) or year as YYYY (2025), compared with the one before; or any range of dates as YYYY-MM-DD/YYYY-MM-DD (2025-07-01/2026-06-30, both days included), compared with the same number of days just before it. One under way counts up to today. */
  period: 'this_month' | 'last_month' | 'this_quarter' | 'this_year' | string;
  /** The period's first day. */
  date_from: string;
  /** The period's last day. */
  date_to: string;
  /** The last day counted: today in a period under way, else its last day. */
  up_to: string;
  /** The tax the business charges: vat, igic or ipsi. */
  tax_kind: string;
  /** The last twelve months up to the period's last day counted. */
  months: MonthOut[];
  /** The period's taxable base by tax rate, the highest rate first. */
  rates: RateOut[];
  /** The five customers with the most revenue in the period. */
  customers: CustomerOut[];
}

export interface RevenueIn {
  /** The period, on the business's calendar: this_month, last_month, this_quarter or this_year (this month by default), or a given month as YYYY-MM (2026-10; one said without its year is the latest that has started), quarter as YYYY-Q1 to YYYY-Q4 (2026-Q1), half-year as YYYY-H1 or YYYY-H2 (2026-H2, the second half) or year as YYYY (2025), compared with the one before; or any range of dates as YYYY-MM-DD/YYYY-MM-DD (2025-07-01/2026-06-30, both days included), compared with the same number of days just before it. One under way counts up to today. */
  period?: 'this_month' | 'last_month' | 'this_quarter' | 'this_year' | string;
}

export interface RevenueOut {
  /** The period, on the business's calendar: this_month, last_month, this_quarter or this_year (this month by default), or a given month as YYYY-MM (2026-10; one said without its year is the latest that has started), quarter as YYYY-Q1 to YYYY-Q4 (2026-Q1), half-year as YYYY-H1 or YYYY-H2 (2026-H2, the second half) or year as YYYY (2025), compared with the one before; or any range of dates as YYYY-MM-DD/YYYY-MM-DD (2025-07-01/2026-06-30, both days included), compared with the same number of days just before it. One under way counts up to today. */
  period: 'this_month' | 'last_month' | 'this_quarter' | 'this_year' | string;
  /** The period's first day. */
  date_from: string;
  /** The period's last day. */
  date_to: string;
  /** The last day counted: today in a period under way, else its last day. */
  up_to: string;
  /** The tax the business charges: vat, igic or ipsi. */
  tax_kind: string;
  /** Revenue without tax, in cents: the documents issued, rectifying ones taken off. */
  base: number;
  /** The tax charged on it, in cents. */
  tax: number;
  /** Revenue with tax, in cents. */
  total: number;
  /** The part of the revenue without tax from invoices, in cents. */
  invoice_base: number;
  /** The part from tickets (simplified invoices), in cents. */
  ticket_base: number;
  /** How many invoices and tickets were issued, rectifying ones apart. */
  documents: number;
  /** The average document without tax, in cents. */
  average: number;
  /** Still to be collected of the period's documents, with tax, in cents. */
  pending_amount: number;
  /** How many of the period's documents are still to be collected. */
  pending_count: number;
  /** The running total without tax at the end of each day, from the period's first day. Up to the last day counted. */
  daily: number[];
  /** The period before, to compare with; none when it has no documents. */
  previous: PreviousOut | null;
  /** How much the revenue without tax changed against the same stretch of the period before, as a whole percentage; none without a period before or with nothing in its stretch. */
  change: number | null;
}

/** An invoice to email. */
export interface SendEmailIn {
  /** Id of the invoice (from a list or a lookup). */
  invoice_id?: string | null;
  /** Number of the invoice as printed, such as FACT-2026-000012. Either this or invoice_id. */
  number?: string | null;
  /** The one email address it goes to. From ERPlora's address, one of the recipients its list of emails gives (the business's own people, who forward it), and without it the email of whoever asks; from an address of the business's own, any, and without it the one on the customer's card. */
  to?: string | null;
  /** A key of the caller's own for THIS email (a new one per email, the same on a retry): asking again with it never sends twice. */
  attempt_key?: string | null;
  /** An address of the business's own to send it from, one of the senders its list of emails gives; without it, ERPlora sends it on the business's behalf. */
  send_from?: string | null;
}

/** A quote to email. */
export interface SendQuoteEmailIn {
  /** Id of the quote. */
  quote_id?: string | null;
  /** Number of the quote as printed, such as PRE-2026-000001. Either this or quote_id. */
  number?: string | null;
  /** The one email address it goes to. From ERPlora's address, one of the recipients its list of emails gives (the business's own people, who forward it), and without it the email of whoever asks; from an address of the business's own, any, and without it the one on the customer's card. */
  to?: string | null;
  /** A key of the caller's own for THIS email (a new one per email, the same on a retry): asking again with it never sends twice. */
  attempt_key?: string | null;
  /** An address of the business's own to send it from, one of the senders its list of emails gives; without it, ERPlora sends it on the business's behalf. */
  send_from?: string | null;
}

export interface SeriesCreateIn {
  /** Code of the series: capitals, digits, hyphen, underscore (TICKET, FACT, RECT…). */
  code: string;
  /** Name of the series. */
  name?: string;
  /** Type of the documents it numbers: F1, F2, F3 or R1–R5. */
  invoice_type: 'F1' | 'F2' | 'F3' | 'R1' | 'R2' | 'R3' | 'R4' | 'R5';
  /** Year it numbers. */
  year: number;
  /** Text before the number; empty = the code. */
  prefix?: string;
  /** Number template with {prefix}, {code}, {year}, {seq} or {seq:01d}…{seq:09d}; empty = PREFIX-YYYY-NNNNNN. */
  format?: string;
  /** The number its first document takes (to continue another system). */
  next_number?: number;
  /** Offered when issuing by hand. */
  is_active?: boolean;
  /** The series a manual invoice proposes; one per year. */
  is_default?: boolean;
}

/** One series as the Series screen shows it, and how it is named outside its screen. */
export interface SeriesDetailOut {
  id: string;
  code: string;
  name: string;
  display_name: string;
  invoice_type: 'F1' | 'F2' | 'F3' | 'R1' | 'R2' | 'R3' | 'R4' | 'R5';
  year: number;
  prefix: string;
  format: string;
  current_number: number;
  /** The number its next document will carry. */
  next_number: string;
  format_locked: boolean;
  is_active: boolean;
  is_default: boolean;
  /** How it is named outside its screen, in the reader's language: its code, its year and its name (e.g. «FACT · 2026 · Invoices»). */
  label: string;
}

/** The numbering series. */
export interface SeriesListIn {
  /** Rows per page, 1 to 100. */
  limit?: number;
  /** Rows to skip. */
  offset?: number;
  /** Free text to search. Code or name. */
  search?: string | null;
  /** Only this code. */
  code?: string | null;
  /** Only this type. */
  invoice_type?: 'F1' | 'F2' | 'F3' | 'R1' | 'R2' | 'R3' | 'R4' | 'R5' | null;
  /** Only this year. */
  year?: number | null;
  /** True: active ones only; false: inactive ones only. */
  is_active?: boolean | null;
  /** True: the default ones only. */
  is_default?: boolean | null;
  /** Column to sort by. */
  sort?: 'code' | 'name' | 'invoice_type' | 'year' | 'current_number' | 'prefix' | 'is_active' | 'is_default';
  /** Sort direction: asc or desc. */
  dir?: 'asc' | 'desc';
}

export interface SeriesOut {
  id: string;
  code: string;
  name: string;
  display_name: string;
  invoice_type: 'F1' | 'F2' | 'F3' | 'R1' | 'R2' | 'R3' | 'R4' | 'R5';
  year: number;
  prefix: string;
  format: string;
  current_number: number;
  /** The number its next document will carry. */
  next_number: string;
  format_locked: boolean;
  is_active: boolean;
  is_default: boolean;
}

export interface SeriesPeekIn {
  /** Id of the series. */
  series_id?: string | null;
  /** Code of the series instead of its id. */
  code?: string | null;
  /** Year of the series named by code; default this year. */
  year?: number | null;
}

export interface SeriesPeekOut {
  series_id: string;
  code: string;
  year: number;
  next_sequence: number;
  next_number: string;
  format_locked: boolean;
}

/** What the edit window of a series has typed, for the number it would give before it is saved. */
export interface SeriesPreviewIn {
  /** Id of the series. */
  series_id: string;
  /** The prefix typed; empty = the code. */
  prefix?: string;
  /** The format typed; empty = PREFIX-YYYY-NNNNNN. */
  format?: string;
  /** The next number typed. */
  next_number: number;
}

export interface SeriesUpdateIn {
  /** Id of the series. */
  series_id: string;
  /** New name. */
  name?: string | null;
  /** New prefix (only while the series has numbered nothing); empty = the code. */
  prefix?: string | null;
  /** New number template (only while the series has numbered nothing); empty = PREFIX-YYYY-NNNNNN. */
  format?: string | null;
  /** New first number (only while the series has numbered nothing). */
  next_number?: number | null;
  /** Offered when issuing by hand. */
  is_active?: boolean | null;
  /** The default series of its year. */
  is_default?: boolean | null;
}

/** The ticket (F2) to replace and the recipient of its full invoice (F3). */
export interface SubstituteIn {
  /** Recipient's name or company name. Leave it out for the one on their card; empty = none, which only a ticket (F2) takes: a full invoice (F1, F3) needs it. */
  customer_name?: string | null;
  /** Recipient's country, ISO 3166-1 alpha-2; empty or ES = Spain. Leave it out for the one on their card. */
  customer_country?: string | null;
  /** Kind of document of a foreign recipient (AEAT IDType): 02 EU VAT number, 03 passport, 04 tax ID of their country, 05 residence certificate, 06 other document, 07 not registered; empty = a Spanish NIF. */
  customer_id_type?: '' | '02' | '03' | '04' | '05' | '06' | '07';
  /** Recipient's tax ID: a Spanish NIF, NIE or CIF (checked), or the foreign document's number. Leave it out for the one on their card; empty = none, which only a ticket (F2) takes: a full invoice (F1, F3) needs it. */
  customer_tax_id?: string | null;
  /** Recipient's address, in one line. Leave it out for the one on their card; empty = none, which only a ticket (F2) takes: a full invoice (F1, F3) needs it. */
  customer_address?: string | null;
  /** Id of a customer card of the Customers app: fills in the recipient's data that is left out. */
  customer_id?: string | null;
  /** A customer card by its name (or a part of it), phone or email (for voice); same as customer_id. */
  customer?: string | null;
  /** Id of the invoice (from a list or a lookup). */
  invoice_id?: string | null;
  /** Number of the invoice as printed, such as FACT-2026-000012. Either this or invoice_id. */
  number?: string | null;
}

/** A new template. */
export interface TemplateCreateIn {
  /** Its colour as #rrggbb, such as #0091ce. A new one without it takes the documents' colour. */
  color?: string | null;
  /** True: new quotes and invoices start from it (no other does any more); false: not. */
  is_default?: boolean | null;
  /** Free blocks in their order: text, or annex (a text on a new page), each a title and plain text. One block of kind lines marks the place of the lines and the totals; without it, the blocks are printed after the totals. The blocks given replace the ones it had. */
  blocks?: BlockIn[] | null;
  /** The footer note new documents start with; empty for none. */
  notes?: string | null;
  /** Its name, one of its own. */
  name: string;
}

export interface TemplateDeletedOut {
  id: string;
  name: string;
}

/** The template whose logo and colour a quote or an invoice shows. */
export interface TemplateLinkOut {
  id: string;
  name: string;
}

export interface TemplateListOut {
  /** The business's templates, by name. */
  templates: TemplateRowOut[];
}

export interface TemplateLogoIn {
  /** The name of the image file. */
  filename: string;
  /** image/jpeg, image/png or image/webp: from the chat, the one the name of the attached image ends in. */
  content_type: 'image/jpeg' | 'image/png' | 'image/webp';
  /** The image in base64, 5 MB at most; from the chat, the name of the one the person attached. */
  data_base64: string;
  /** Id of the template (from invoice.template.list). */
  template_id: string;
}

export interface TemplateOut {
  id: string;
  name: string;
  /** Whether new quotes and invoices start from it. */
  is_default: boolean;
  /** Its colour as #rrggbb, such as #0091ce. */
  color: string;
  /** The logo its documents show: its own, else the business's; empty when there is neither. */
  logo_url: string;
  /** Whether the logo is its own and not the business's. */
  own_logo: boolean;
  /** The free blocks new documents start with, in their order. */
  blocks: BlockOut[];
  /** The footer note new documents start with; empty for none. */
  notes: string;
}

export interface TemplateRefIn {
  /** Id of the template (from invoice.template.list). */
  template_id: string;
}

export interface TemplateRowOut {
  id: string;
  name: string;
  /** Whether new quotes and invoices start from it. */
  is_default: boolean;
  /** Its colour as #rrggbb, such as #0091ce. */
  color: string;
  /** The logo its documents show: its own, else the business's; empty when there is neither. */
  logo_url: string;
  /** Whether the logo is its own and not the business's. */
  own_logo: boolean;
}

/** What changes of a template: only what is sent. */
export interface TemplateUpdateIn {
  /** Its colour as #rrggbb, such as #0091ce. A new one without it takes the documents' colour. */
  color?: string | null;
  /** True: new quotes and invoices start from it (no other does any more); false: not. */
  is_default?: boolean | null;
  /** Free blocks in their order: text, or annex (a text on a new page), each a title and plain text. One block of kind lines marks the place of the lines and the totals; without it, the blocks are printed after the totals. The blocks given replace the ones it had. */
  blocks?: BlockIn[] | null;
  /** The footer note new documents start with; empty for none. */
  notes?: string | null;
  /** Id of the template (from invoice.template.list). */
  template_id: string;
  /** Its new name, one of its own. */
  name?: string | null;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** The products (Inventory) and services (Services) a quote or a manual invoice can take as an item line: each with its description, its unit_price without tax in cents and the rate and key of its tax category; one no tax rule applies to comes without price or rate, and no_tax_rule gives the reason. sources lists which of the two catalogs the caller can take from, and apps_not_on which of the two apps is not on in the business: nothing of it was searched. */
    'invoice.catalog_item.search': { input: CatalogItemListIn; output: CatalogItemsOut };
    /** The copy of the PDF one email of an invoice carried. */
    'invoice.email.copy': { input: EmailCopyIn; output: EmailCopyOut };
    /** The emails of an invoice. */
    'invoice.email.list': { input: EmailListIn; output: EmailListOut };
    /** An invoice to email. */
    'invoice.email.send': { input: SendEmailIn; output: InvoiceEmailOut };
    /** The invoice in force of a sale (its full invoice if its ticket was replaced). */
    'invoice.invoice.by_source': { input: BySourceIn; output: BySourceOut };
    /** The rate and the equivalence surcharge that tax categories, by their keys, give an item of an invoice on its date: today's without one, and none where no tax rule applies that day. */
    'invoice.invoice.category_rates': { input: CategoryRatesIn; output: CategoryRatesOut };
    /** A manual invoice: VAT on top of each price, closed once per rate. */
    'invoice.invoice.create': { input: InvoiceCreateIn; output: InvoiceOut };
    /** Issue the fiscal document of a charged sale (by its id or its number): its ticket (F2) or, when it was charged as an invoice, its full invoice (F1). It is issued by itself when the sale is charged, so a charged sale already has it unless it was left pending: asking again issues nothing and answers that one (issued false, already true). A customer who asks for a full invoice of a sale charged with a ticket gets it with invoice.invoice.substitute on that ticket (the sale's invoice_id). */
    'invoice.invoice.create_from_sale': { input: FromSaleIn; output: IssueOut };
    /** The printable document of an invoice. */
    'invoice.invoice.document': { input: DocumentIn; output: DocumentOut };
    /** The invoices to put in the file: the list's search and filters. */
    'invoice.invoice.export': { input: InvoiceExportIn; output: InvoiceExportOut };
    /** One invoice with its lines, breakdown and links. */
    'invoice.invoice.get': { input: InvoiceGetIn; output: InvoiceOut };
    /** A typed rate is declared subject, with the territory's tax (TAX-F11): a rule of another tax (a regional one kept with another tax; the national VAT never applies in a territory with its own) or an exempt one is never proposed. */
    'invoice.invoice.line_defaults': { input: Record<string, never>; output: LineDefaultsOut };
    /** The invoices, newest first unless sorted otherwise. */
    'invoice.invoice.list': { input: InvoiceListIn; output: Page_InvoiceRowOut_ };
    /** An issued invoice to mark as paid now. */
    'invoice.invoice.mark_paid': { input: MarkPaidIn; output: InvoiceOut };
    /** The printable document of an invoice. */
    'invoice.invoice.page': { input: DocumentIn; output: DocumentPageOut };
    /** The printable document of an invoice. */
    'invoice.invoice.pdf': { input: DocumentIn; output: InvoicePdfOut };
    /** Prints an invoice's A4 page (by its id or number) on the system printer, in the reader's language and with its VeriFactu QR; duplicate marks it as a copy. Each call prints one. With no system printer for it (or its VeriFactu record unreadable) it fails with the reason and nothing is printed. waits_for_device tells whether it waits in the queue for a device to print it. It issues nothing. */
    'invoice.invoice.print': { input: DocumentIn; output: PaperOut };
    /** The rectifying invoice that rectifying an invoice (by its number) with that reason and type would issue now, before issuing it: the invoice it rectifies (number, date, customer, total and what is left of it), its type (R1 by default, R5 for a ticket), the reason, this year's RECT series and the next number (not reserved: another one issued before takes it), today's date, and its base, tax, total and lines in negative. It changes nothing and takes no number: invoice.invoice.rectify issues it. When the invoice cannot be rectified it is refused with the reason. */
    'invoice.invoice.rectification_preview': { input: RectificationPreviewIn; output: RectificationPreviewOut };
    /** A rectification of what is left of an invoice, dated today. */
    'invoice.invoice.rectify': { input: RectifyIn; output: IssueOut };
    /** A refund of the Sales app (also the payload of ``sale.sale.refunded``, whose other keys are ignored). */
    'invoice.invoice.rectify_from_refund': { input: FromRefundIn; output: IssueOut };
    /** A voided sale (also the payload of ``sale.sale.voided``, whose other keys are ignored). */
    'invoice.invoice.rectify_from_void': { input: FromVoidIn; output: IssueOut };
    'invoice.invoice.revenue': { input: RevenueIn; output: RevenueOut };
    'invoice.invoice.revenue_breakdown': { input: RevenueIn; output: RevenueBreakdownOut };
    /** Give a customer the full invoice of their ticket (by its id or number): a full invoice (F3) that replaces it, with the ticket's very figures. The ticket is not touched. It needs the customer's name, tax ID and address: what is left out comes from their customer card, and one that neither gives refuses it, so ask the customer for it before. A ticket has one full invoice: asking again answers it without issuing another. */
    'invoice.invoice.substitute': { input: SubstituteIn; output: IssueOut };
    /** What the documents of the list add up to with its same search and filters, tax included: how much was issued, how much of it is still to be collected and how much of that is overdue, each with its count. */
    'invoice.invoice.totals': { input: InvoiceFiltersIn; output: InvoiceTotalsOut };
    /** The business's tax identity. */
    'invoice.issuer.get': { input: Record<string, never>; output: IssuerOut };
    'invoice.issuer.update': { input: IssuerIn; output: IssuerOut };
    'invoice.numbering.allocations': { input: AllocationsIn; output: Page_AllocationOut_ };
    'invoice.numbering.gaps': { input: GapsIn; output: Page_GapOut_ };
    /** Whether this year's numbering is set up. */
    'invoice.numbering.status': { input: Record<string, never>; output: NumberingStatusOut };
    /** The business's payment details: only what is sent changes. */
    'invoice.payment_details.update': { input: PaymentDetailsIn; output: IssuerOut };
    /** The ticket's code and the recipient of its full invoice (name, tax ID and address are required). */
    'invoice.public.substitute': { input: PublicSubstituteIn; output: PublicIssueOut };
    'invoice.public.ticket': { input: PublicCodeIn; output: PublicTicketOut };
    /** A draft or pending quote the customer answered, or a draft sent to them. */
    'invoice.quote.accept': { input: QuoteDecisionIn; output: QuoteOut };
    /** The products and the services an item of a quote can take, for whoever makes quotes and issues no invoices: each with its price before tax and the key and rate of its tax category. */
    'invoice.quote.catalog': { input: CatalogItemListIn; output: CatalogItemsOut };
    /** The rate and the equivalence surcharge that tax categories, by their keys, give an item of a quote on its date: today's without one, and none where no tax rule applies that day. */
    'invoice.quote.category_rates': { input: CategoryRatesIn; output: CategoryRatesOut };
    /** An accepted or partially invoiced quote and what its invoice says: what is left out is the quote's (the rows, what is left to invoice of it). */
    'invoice.quote.convert': { input: QuoteConvertIn; output: QuoteOut };
    /** A quote: the customer's name (or their card) and free lines; the tax on top of each price, closed once per rate. */
    'invoice.quote.create': { input: QuoteCreateIn; output: QuoteOut };
    /** A quote, by its id or its number. */
    'invoice.quote.get': { input: QuoteRefIn; output: QuoteOut };
    /** The business's legal name, tax ID, address and payment details as its quotes print them, for whoever sees quotes and no invoices. */
    'invoice.quote.issuer': { input: Record<string, never>; output: IssuerOut };
    /** The rate a line of a quote starts with when its rate is typed by hand: the territory's general one, or none when it has no rule of its own. */
    'invoice.quote.line_defaults': { input: Record<string, never>; output: LineDefaultsOut };
    /** The quotes, newest first unless sorted otherwise. */
    'invoice.quote.list': { input: QuoteListIn; output: Page_QuoteRowOut_ };
    /** A draft or pending quote the customer answered, or a draft sent to them. */
    'invoice.quote.mark_sent': { input: QuoteDecisionIn; output: QuoteOut };
    /** A quote, by its id or its number. */
    'invoice.quote.page': { input: QuoteRefIn; output: DocumentPageOut };
    /** A quote, by its id or its number. */
    'invoice.quote.pdf': { input: QuoteRefIn; output: QuotePdfOut };
    /** A draft or pending quote the customer answered, or a draft sent to them. */
    'invoice.quote.reject': { input: QuoteDecisionIn; output: QuoteOut };
    /** What changes of a draft or pending quote: only what is sent. */
    'invoice.quote.update': { input: QuoteUpdateIn; output: QuoteOut };
    /** The copy of the PDF one email of a quote carried. */
    'invoice.quote_email.copy': { input: QuoteEmailCopyIn; output: EmailCopyOut };
    /** The emails of a quote. */
    'invoice.quote_email.list': { input: QuoteEmailListIn; output: EmailListOut };
    /** A quote to email. */
    'invoice.quote_email.send': { input: SendQuoteEmailIn; output: InvoiceEmailOut };
    /** This year's numbering of the quotes. */
    'invoice.quote_numbering.get': { input: Record<string, never>; output: QuoteNumberingOut };
    /** The number the next quote would get with a prefix and a format still to be saved: it neither uses the number nor saves anything. */
    'invoice.quote_numbering.preview': { input: QuoteNumberingPreviewIn; output: QuoteNumberingOut };
    /** Only what is sent changes; it numbers the quotes made from now on. */
    'invoice.quote_numbering.update': { input: QuoteNumberingIn; output: QuoteNumberingOut };
    /** One product of Inventory or service of Services a line names, by its id: exactly one. */
    'invoice.record.get': { input: RecordRefIn; output: BaseRecordNameOut };
    /** A refund of the Sales app, by its id. */
    'invoice.refund.get': { input: RefundGetIn; output: RefundOut };
    'invoice.series.create': { input: SeriesCreateIn; output: SeriesOut };
    /** Named as the Series screen's card titles it, with its name in the reader's language: «FACT · 2026 · Invoices». */
    'invoice.series.get': { input: SeriesPeekIn; output: SeriesDetailOut };
    /** The numbering series. */
    'invoice.series.list': { input: SeriesListIn; output: Page_SeriesOut_ };
    'invoice.series.peek_next': { input: SeriesPeekIn; output: SeriesPeekOut };
    /** The number the next document of a series would get with a prefix, a format and a next number still to be saved: it neither uses the number nor saves anything. A series that already numbered a document answers its own, which a change would not move. */
    'invoice.series.preview': { input: SeriesPreviewIn; output: SeriesPeekOut };
    'invoice.series.update': { input: SeriesUpdateIn; output: SeriesOut };
    /** A new template. */
    'invoice.template.create': { input: TemplateCreateIn; output: TemplateOut };
    'invoice.template.delete': { input: TemplateRefIn; output: TemplateDeletedOut };
    'invoice.template.get': { input: TemplateRefIn; output: TemplateOut };
    /** The business's templates. */
    'invoice.template.list': { input: Record<string, never>; output: TemplateListOut };
    /** Remove the logo of its own that a template of quotes and invoices has: its documents show the business's logo again. Nothing changes when it had none. */
    'invoice.template.logo_remove': { input: TemplateRefIn; output: TemplateOut };
    /** The template's own logo from now on, in place of the business's. */
    'invoice.template.logo_set': { input: TemplateLogoIn; output: TemplateOut };
    /** What changes of a template: only what is sent. */
    'invoice.template.update': { input: TemplateUpdateIn; output: TemplateOut };
  }
}
