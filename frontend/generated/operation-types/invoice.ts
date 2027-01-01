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
  /** Code of the series that handed the number out. */
  series_code: string;
  /** Year of the series. */
  year: number;
  /** The number within its series and year. */
  sequence: number;
  /** The number as written on the document, such as FACT-2026-000045. */
  number: string;
  /** Id of the invoice that carries it. */
  invoice_id: string;
  /** Type of that invoice: F1, F2 (ticket), F3 or R1–R5. */
  invoice_type: 'F1' | 'F2' | 'F3' | 'R1' | 'R2' | 'R3' | 'R4' | 'R5';
  /** When that invoice was issued: date and time, ISO 8601 with its UTC offset. */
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
  /** text (a titled text), annex (a text on a new page) or lines (the place of the lines and the totals). */
  kind: 'text' | 'annex' | 'lines';
  /** Its title; may be empty. */
  title: string;
  /** Its plain text, with its line breaks. */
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
  /** Whether the sale has an invoice in force. */
  found: boolean;
  /** Its document in force; none while it has none. */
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
  /** Key of the tax category of the Taxes app. */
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
  /** The rate of each tax category asked for. */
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
  /** Id of the linked document: an invoice or a quote. */
  id: string;
  /** Its number as printed. */
  number: string;
  /** Whether whoever asks may open it; if not, only its number is shown. */
  can_open: boolean;
}

export interface DocumentOut {
  /** Id of the invoice. */
  invoice_id: string;
  /** Its number as printed. */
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
  /** Code of the series with the gap. */
  series_code: string;
  /** Year of the series. */
  year: number;
  /** The last number recorded before the gap. */
  after_sequence: number;
  /** The first number missing. */
  missing_from: number;
  /** The first number recorded after the gap. */
  next_recorded: number;
  /** How many numbers are missing in the stretch. */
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
  /** Id of the email: the one invoice.email.copy or invoice.quote_email.copy takes. */
  id: string;
  /** The address it goes to; empty once the customer's personal data was erased. */
  to: string | null;
  /** queued and sending: on its way; sent: the mail server took it; failed. */
  status: 'queued' | 'sending' | 'sent' | 'failed';
  /** When it was asked for: date and time, ISO 8601 with its UTC offset. */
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
  /** Its place in the document's table, from 1. */
  position: number;
  /** item (a priced row), section (a title that groups the items under it, with their subtotal) or note (a line of text). */
  kind: 'item' | 'section' | 'note';
  /** What the row says: what is invoiced or quoted, a section's title or a note's text. */
  description: string;
  /** Quantity, up to three decimals. */
  quantity: string;
  /** Tax rate of the row, % (VAT, IGIC or IPSI). */
  tax_rate: string;
  /** Key of the tax category of the Taxes app that gave its rate; empty for a rate typed by hand. */
  tax_category_key: string;
  /** Taxable base of the row, after its discount and without tax, in the minor unit of its currency. */
  base_amount: number;
  /** Tax of the row, in the minor unit of its currency. */
  tax_amount: number;
  /** Total of the row with tax, in the minor unit of its currency. */
  total_amount: number;
  /** A section's subtotal in cents: its items' bases. */
  subtotal: number | null;
  /** Id of the product of the Inventory app it came from; none if none. */
  product_id: string | null;
  /** Id of the service of the Services app it came from; none if none. */
  service_id: string | null;
  /** Id of the row. */
  id: string;
  /** The unit its quantity is counted in and its price is for («kg»); empty for a count of units. */
  unit: '' | 'kg' | 'g' | 't' | 'l' | 'ml' | 'min' | 'h';
  /** Unit price WITHOUT VAT and before any discount, in cents with two decimals. */
  unit_price: string;
  /** Discount of the line WITHOUT VAT, in cents, with the line's sign (0 = none). */
  discount_amount: number;
  /** Equivalence surcharge rate of the row, % (0 = none). */
  surcharge_rate: string;
}

export interface InvoiceLinkOut {
  /** Id of the linked invoice. */
  id: string;
  /** Its number as printed, such as RECT-2026-000003. */
  number: string;
  /** Its type: F1, F2 (ticket), F3 or R1–R5. */
  invoice_type: 'F1' | 'F2' | 'F3' | 'R1' | 'R2' | 'R3' | 'R4' | 'R5';
  /** issued (not paid yet), paid or cancelled (rectified in full). */
  status: 'issued' | 'paid' | 'cancelled';
  /** Its issue date (YYYY-MM-DD). */
  issue_date: string;
  /** Its total with tax, in cents; negative on a rectifying invoice. */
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
  /** The issuer's legal name as it was when the document was issued. */
  issuer_name: string;
  /** The issuer's tax ID as kept: the one VeriFactu declares and the QR carries. */
  issuer_tax_id: string;
  /** The issuer's tax ID as the document prints it: its EU VAT number (ESB27593136) while it is registered for intra-EU operations (ROI), its tax ID as kept otherwise. */
  issuer_vat_number: string;
  /** The issuer's address in one line, as it was when the document was issued. */
  issuer_address: string;
  /** The issuer's country, ISO 3166-1 alpha-2. */
  issuer_country: string;
  /** Taxable base without tax, in the minor unit of its currency (cents in EUR). */
  base_amount: number;
  /** The tax charged on the base, in the minor unit of its currency. */
  tax_amount: number;
  /** Total with tax, in the minor unit of its currency. */
  total_amount: number;
  /** Its currency, ISO 4217 (EUR). */
  currency: string;
  /** The decimals of its currency (2 in EUR, 0 in JPY): its amounts' minor unit. */
  currency_decimals: number;
  /** Id of the invoice. */
  id: string;
  /** Its number as printed, such as FACT-2026-000045. */
  number: string;
  /** F1 invoice, F2 ticket, F3 invoice replacing a ticket, R1–R5 rectifying. */
  invoice_type: 'F1' | 'F2' | 'F3' | 'R1' | 'R2' | 'R3' | 'R4' | 'R5';
  /** Code of the series that numbered it (FACT, TICKET, RECT…). */
  series_code: string;
  /** Year of the series that numbered it. */
  year: number;
  /** Its issue date (YYYY-MM-DD). */
  issue_date: string;
  /** The day it has to be paid by; none if it does not say one. */
  due_date: string | null;
  /** When it was issued: date and time, ISO 8601 with its UTC offset. */
  issued_at: string;
  /** Recipient's name or company name; empty on a ticket without one. */
  customer_name: string;
  /** Recipient's tax ID; empty on a ticket without one. */
  customer_tax_id: string;
  /** issued (not paid yet), paid or cancelled (rectified in full). */
  status: 'issued' | 'paid' | 'cancelled';
  /** How it was born: sale, manual, substitution, rectification, refund, void, or platform (issued by erplora.com). */
  source_type: 'sale' | 'manual' | 'substitution' | 'rectification' | 'refund' | 'void' | 'platform';
  /** Id of the invoice it rectifies; none if it rectifies none. */
  rectifies_id: string | null;
  /** Number of the invoice it rectifies; empty if it rectifies none. */
  rectifies_number: string;
  /** A ticket replaced by a full invoice (F3). */
  substituted: boolean;
  /** Issued and not paid, and its due date has passed. */
  overdue: boolean;
  /** Its status as the list shows it: overdue when it is, else status. */
  shown_status: 'issued' | 'paid' | 'cancelled' | 'overdue';
  /** It can be marked paid: an ordinary invoice, issued and not paid yet. */
  can_mark_paid: boolean;
  /** It can be rectified: an ordinary invoice not from erplora.com, not cancelled nor replaced by a full one. */
  can_rectify: boolean;
  /** A full invoice (F3) can replace it: a ticket (F2) not from erplora.com, not cancelled, replaced nor rectified. */
  can_substitute: boolean;
  /** Id of the series that numbered it. */
  series_id: string;
  /** Its number within its series and year. */
  sequence: number;
  /** Date of the operation invoiced (YYYY-MM-DD). */
  operation_date: string;
  /** Id of the recipient's card in Customers; none without one. */
  customer_id: string | null;
  /** Recipient's address as printed; empty on a ticket without one. */
  customer_address: string;
  /** Recipient's country, ISO 3166-1 alpha-2; empty = the business's own. */
  customer_country: string;
  /** Kind of document of a foreign recipient (AEAT IDType): 02 EU VAT number, 03 passport, 04 tax ID of their country, 05 residence certificate, 06 other document, 07 not registered; empty = a Spanish NIF. */
  customer_id_type: string;
  /** The reason of a rectifying invoice, printed on it; empty on any other. */
  description: string;
  /** The customer's contact person it is addressed to; empty without one. */
  customer_contact: string;
  /** Free notes printed on it; empty without them. */
  notes: string;
  /** Base and quotas by tax, regime, qualification and rate. */
  tax_breakdown: BreakdownOut[];
  /** I: by differences; S: by substitution; empty if not rectifying. */
  rectification_kind: string;
  /** Id of the sale (Sales) it comes from; none for any other. */
  sale_id: string | null;
  /** Number of the sale it comes from, as its ticket prints it; else empty. */
  sale_number: string;
  /** Id of the refund (Sales) it rectifies; none for any other. */
  refund_id: string | null;
  /** The invoice it rectifies; none if it rectifies none. */
  rectifies: InvoiceLinkOut | null;
  /** The ticket (F2) it replaces; else none. */
  substitutes: InvoiceLinkOut | null;
  /** The full invoice (F3) that replaced it; else none. */
  substituted_by: InvoiceLinkOut | null;
  /** Its rectifying invoices, the oldest first. */
  rectifications: InvoiceLinkOut[];
  /** The quote it was made from; none for any other invoice. */
  quote: DocumentLinkOut | null;
  /** The template whose logo and colour it shows; none: the business's logo and the usual colour. */
  template: TemplateLinkOut | null;
  /** What is left of it after its rectifications, cents. */
  remaining: number;
  /** When it was marked paid, ISO 8601; none while it is not. */
  paid_at: string | null;
  /** Who issued it; by_platform says whether it was erplora.com. */
  created_by: string;
  /** No person did it (created_by): the platform (the system, an automation, a recovery). */
  by_platform: boolean;
  /** Its rows in their order: items, sections and notes. */
  lines: InvoiceLineOut[];
  /** Its free blocks in their order (text, annex, lines). */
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
  /** Taxable base without tax, in the minor unit of its currency (cents in EUR). */
  base_amount: number;
  /** The tax charged on the base, in the minor unit of its currency. */
  tax_amount: number;
  /** Total with tax, in the minor unit of its currency. */
  total_amount: number;
  /** Its currency, ISO 4217 (EUR). */
  currency: string;
  /** The decimals of its currency (2 in EUR, 0 in JPY): its amounts' minor unit. */
  currency_decimals: number;
  /** Id of the invoice. */
  id: string;
  /** Its number as printed, such as FACT-2026-000045. */
  number: string;
  /** F1 invoice, F2 ticket, F3 invoice replacing a ticket, R1–R5 rectifying. */
  invoice_type: 'F1' | 'F2' | 'F3' | 'R1' | 'R2' | 'R3' | 'R4' | 'R5';
  /** Code of the series that numbered it (FACT, TICKET, RECT…). */
  series_code: string;
  /** Year of the series that numbered it. */
  year: number;
  /** Its issue date (YYYY-MM-DD). */
  issue_date: string;
  /** The day it has to be paid by; none if it does not say one. */
  due_date: string | null;
  /** When it was issued: date and time, ISO 8601 with its UTC offset. */
  issued_at: string;
  /** Recipient's name or company name; empty on a ticket without one. */
  customer_name: string;
  /** Recipient's tax ID; empty on a ticket without one. */
  customer_tax_id: string;
  /** issued (not paid yet), paid or cancelled (rectified in full). */
  status: 'issued' | 'paid' | 'cancelled';
  /** How it was born: sale, manual, substitution, rectification, refund, void, or platform (issued by erplora.com). */
  source_type: 'sale' | 'manual' | 'substitution' | 'rectification' | 'refund' | 'void' | 'platform';
  /** Id of the invoice it rectifies; none if it rectifies none. */
  rectifies_id: string | null;
  /** Number of the invoice it rectifies; empty if it rectifies none. */
  rectifies_number: string;
  /** A ticket replaced by a full invoice (F3). */
  substituted: boolean;
  /** Issued and not paid, and its due date has passed. */
  overdue: boolean;
  /** Its status as the list shows it: overdue when it is, else status. */
  shown_status: 'issued' | 'paid' | 'cancelled' | 'overdue';
  /** It can be marked paid: an ordinary invoice, issued and not paid yet. */
  can_mark_paid: boolean;
  /** It can be rectified: an ordinary invoice not from erplora.com, not cancelled nor replaced by a full one. */
  can_rectify: boolean;
  /** A full invoice (F3) can replace it: a ticket (F2) not from erplora.com, not cancelled, replaced nor rectified. */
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
  /** Whether its legal name, tax ID and address are set: without them no document is issued. */
  configured: boolean;
  /** Legal name of the business. */
  legal_name: string;
  /** Tax ID of the business (a Spanish NIF or CIF). */
  tax_id: string;
  /** Street and number. */
  address: string;
  /** Postal code. */
  postal_code: string;
  /** City. */
  city: string;
  /** Province. */
  province: string;
  /** Country of the business, ISO 3166-1 alpha-2. */
  country: string;
  /** The whole address in one line, as documents print it: «Calle de Toledo 45, 28005 Madrid (Madrid)». */
  address_line: string;
  /** Where it comes from: manual (typed in the Hub) or saas (from the ERPlora account). */
  source: 'manual' | 'saas';
  /** Version of the ERPlora account's data it was last copied from; none if never. */
  synced_version: number | null;
  /** When it was last copied from the ERPlora account: date and time, ISO 8601; none if never. */
  synced_at: string | null;
  /** When it was last changed: date and time, ISO 8601; none while it is not set up. */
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
  /** The year it looks at: this one. */
  fiscal_year: number;
  /** How many ordinary series (F1, F2, F3) the year has. */
  ordinary_series: number;
  /** How many rectifying series (R1–R5) the year has. */
  rectifying_series: number;
  /** How many of the year's series are the default one (one at most). */
  default_series: number;
  /** How many series the year has in all. */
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
  /** What the line says: the original's line or, by differences, what of that rate came back. */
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
  /** Its place in the document's table, from 1. */
  position: number;
  /** item (a priced row), section (a title that groups the items under it, with their subtotal) or note (a line of text). */
  kind: 'item' | 'section' | 'note';
  /** What the row says: what is invoiced or quoted, a section's title or a note's text. */
  description: string;
  /** Quantity, up to three decimals. */
  quantity: string;
  /** Tax rate of the row, % (VAT, IGIC or IPSI). */
  tax_rate: string;
  /** Key of the tax category of the Taxes app that gave its rate; empty for a rate typed by hand. */
  tax_category_key: string;
  /** Taxable base of the row, after its discount and without tax, in the minor unit of its currency. */
  base_amount: number;
  /** Tax of the row, in the minor unit of its currency. */
  tax_amount: number;
  /** Total of the row with tax, in the minor unit of its currency. */
  total_amount: number;
  /** A section's subtotal in cents: its items' bases. */
  subtotal: number | null;
  /** Id of the product of the Inventory app it came from; none if none. */
  product_id: string | null;
  /** Id of the service of the Services app it came from; none if none. */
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
  /** Text before the number, such as PRE. */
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
  /** Taxable base without tax, in the minor unit of its currency (cents in EUR). */
  base_amount: number;
  /** The tax charged on the base, in the minor unit of its currency. */
  tax_amount: number;
  /** Total with tax, in the minor unit of its currency. */
  total_amount: number;
  /** Its currency, ISO 4217 (EUR). */
  currency: string;
  /** The decimals of its currency (2 in EUR, 0 in JPY): its amounts' minor unit. */
  currency_decimals: number;
  /** Id of the quote. */
  id: string;
  /** Its number as printed, such as PRE-2026-000012. */
  number: string;
  /** draft, pending, accepted, rejected, partially_invoiced or invoiced. */
  status: 'draft' | 'pending' | 'accepted' | 'rejected' | 'partially_invoiced' | 'invoiced';
  /** Pending and its validity has passed. */
  expired: boolean;
  /** Its status as the list shows it: expired when it is, else status. */
  shown_status: 'draft' | 'pending' | 'accepted' | 'rejected' | 'partially_invoiced' | 'invoiced' | 'expired';
  /** Its date (YYYY-MM-DD). */
  date: string;
  /** Last day it is valid (YYYY-MM-DD). */
  valid_until: string;
  /** Id of the customer's card of the Customers app; none without one. */
  customer_id: string | null;
  /** Customer's name or company name. */
  customer_name: string;
  /** The customer's contact person it is addressed to; empty without one. */
  customer_contact: string;
  /** Notes printed under the totals; empty without them. */
  notes: string;
  /** Its rows in their order: items, sections and notes. */
  lines: QuoteLineOut[];
  /** Its free blocks in their order: titled texts, annexes and the place of the lines. */
  blocks: BlockOut[];
  /** When it was accepted or rejected. */
  decided_at: string | null;
  /** Who accepted or rejected it. */
  decided_by: string;
  /** No person did it (decided_by): the platform (the system, an automation, a recovery). */
  decided_by_platform: boolean;
  /** When it was made: date and time, ISO 8601 with its UTC offset. */
  created_at: string;
  /** Who made it; created_by_platform says whether it was erplora.com. */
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
  /** Taxable base without tax, in the minor unit of its currency (cents in EUR). */
  base_amount: number;
  /** The tax charged on the base, in the minor unit of its currency. */
  tax_amount: number;
  /** Total with tax, in the minor unit of its currency. */
  total_amount: number;
  /** Its currency, ISO 4217 (EUR). */
  currency: string;
  /** The decimals of its currency (2 in EUR, 0 in JPY): its amounts' minor unit. */
  currency_decimals: number;
  /** Id of the quote. */
  id: string;
  /** Its number as printed, such as PRE-2026-000012. */
  number: string;
  /** draft, pending, accepted, rejected, partially_invoiced or invoiced. */
  status: 'draft' | 'pending' | 'accepted' | 'rejected' | 'partially_invoiced' | 'invoiced';
  /** Pending and its validity has passed. */
  expired: boolean;
  /** Its status as the list shows it: expired when it is, else status. */
  shown_status: 'draft' | 'pending' | 'accepted' | 'rejected' | 'partially_invoiced' | 'invoiced' | 'expired';
  /** Its date (YYYY-MM-DD). */
  date: string;
  /** Last day it is valid (YYYY-MM-DD). */
  valid_until: string;
  /** Id of the customer's card of the Customers app; none without one. */
  customer_id: string | null;
  /** Customer's name or company name. */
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
  /** Its currency, ISO 4217 (EUR). */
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
  /** Id of the refund of the Sales app. */
  id: string;
  /** Id of the sale it gives back. */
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
  /** Id of the series. */
  id: string;
  /** Code of the series (FACT, TICKET, RECT…). */
  code: string;
  /** Its name as kept. */
  name: string;
  /** Its name in the reader's language: a series created on its own reads translated. */
  display_name: string;
  /** Type of the documents it numbers: F1, F2, F3 or R1–R5. */
  invoice_type: 'F1' | 'F2' | 'F3' | 'R1' | 'R2' | 'R3' | 'R4' | 'R5';
  /** Year it numbers. */
  year: number;
  /** Text before the number. */
  prefix: string;
  /** Number template with {prefix}, {code}, {year} and {seq}; empty = PREFIX-YYYY-NNNNNN. */
  format: string;
  /** The last number it handed out in its year; 0 before its first document. */
  current_number: number;
  /** The number its next document will carry. */
  next_number: string;
  /** Whether its prefix, format and next number are frozen because it has numbered a document. */
  format_locked: boolean;
  /** Whether it is offered when issuing by hand. */
  is_active: boolean;
  /** Whether it is the series a manual invoice proposes in its year. */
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
  /** Id of the series. */
  id: string;
  /** Code of the series (FACT, TICKET, RECT…). */
  code: string;
  /** Its name as kept. */
  name: string;
  /** Its name in the reader's language: a series created on its own reads translated. */
  display_name: string;
  /** Type of the documents it numbers: F1, F2, F3 or R1–R5. */
  invoice_type: 'F1' | 'F2' | 'F3' | 'R1' | 'R2' | 'R3' | 'R4' | 'R5';
  /** Year it numbers. */
  year: number;
  /** Text before the number. */
  prefix: string;
  /** Number template with {prefix}, {code}, {year} and {seq}; empty = PREFIX-YYYY-NNNNNN. */
  format: string;
  /** The last number it handed out in its year; 0 before its first document. */
  current_number: number;
  /** The number its next document will carry. */
  next_number: string;
  /** Whether its prefix, format and next number are frozen because it has numbered a document. */
  format_locked: boolean;
  /** Whether it is offered when issuing by hand. */
  is_active: boolean;
  /** Whether it is the series a manual invoice proposes in its year. */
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
  /** Id of the series. */
  series_id: string;
  /** Code of the series. */
  code: string;
  /** Year of the series. */
  year: number;
  /** The number within the series its next document will take. */
  next_sequence: number;
  /** The number its next document will carry, written with its format; NOT reserved. */
  next_number: string;
  /** Whether its prefix, format and next number are frozen because it has numbered a document. */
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
  /** Id of the template deleted. */
  id: string;
  /** Its name. */
  name: string;
}

/** The template whose logo and colour a quote or an invoice shows. */
export interface TemplateLinkOut {
  /** Id of the template. */
  id: string;
  /** Its name. */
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
  /** Id of the template. */
  id: string;
  /** Its name. */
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
  /** Id of the template. */
  id: string;
  /** Its name. */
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
    /** Search the products (Inventory) and services (Services) a manual invoice or a quote can take as an item line, with their price before tax and their tax rate. An item no tax rule applies to comes without price or rate (no_tax_rule says why), and an app that is not on is not searched: apps_not_on names it. invoice.quote.catalog is the same search for whoever only makes quotes. */
    'invoice.catalog_item.search': { input: CatalogItemListIn; output: CatalogItemsOut };
    /** Write the PDF file one email of an invoice carried, exactly as its customer got it, for the person to keep, even if the invoice's look changed since. invoice.invoice.pdf writes the invoice as it prints today. */
    'invoice.email.copy': { input: EmailCopyIn; output: EmailCopyOut };
    /** List the emails one invoice was sent in, newest first: to which address, when, whether each left and, if not, why. It also gives the email on the customer's card and whom it may go to from ERPlora's address. */
    'invoice.email.list': { input: EmailListIn; output: EmailListOut };
    /** Email one invoice with its PDF, really and once per call; invoice.email.list then says whether it left. From ERPlora's address it goes only to one of the business's people (the recipient given, or whoever asks), who forwards it; from an address of the business's own, to the address given or the one on the customer's card. The invoice does not change. */
    'invoice.email.send': { input: SendEmailIn; output: InvoiceEmailOut };
    /** Find the invoice in force of a sale, by the sale's number of the day or its id: its ticket or invoice, or the full invoice that replaced its ticket. found is false while the sale has none. */
    'invoice.invoice.by_source': { input: BySourceIn; output: BySourceOut };
    /** The rate and the equivalence surcharge that tax categories, by their keys, give an item of an invoice on its date. Without a date, today's; none where no tax rule applies that day. */
    'invoice.invoice.category_rates': { input: CategoryRatesIn; output: CategoryRatesOut };
    /** Issue an invoice by hand, numbered in its series. A full invoice (F1) needs the customer's name, tax ID and address; a ticket series issues a simplified one (F2). Its rows are items (unit price without VAT, in cents), sections and notes, and the server computes the VAT, closed once per rate. It is dated today unless issue_date says an earlier day; once issued it is never edited, only corrected with a rectifying invoice. Sections and notes carry no amount and are not sent to the tax agency. */
    'invoice.invoice.create': { input: InvoiceCreateIn; output: InvoiceOut };
    /** Issue the fiscal document of a charged sale (by its id or its number): its ticket (F2) or, when it was charged as an invoice, its full invoice (F1). It is issued by itself when the sale is charged, so a charged sale already has it unless it was left pending: asking again issues nothing and answers that one (issued false, already true). A customer who asks for a full invoice of a sale charged with a ticket gets it with invoice.invoice.substitute on that ticket (the sale's invoice_id). */
    'invoice.invoice.create_from_sale': { input: FromSaleIn; output: IssueOut };
    /** The printable A4 document of an invoice, by its id or number, as a whole HTML page in the reader's language. It shows issuer, recipient, lines, tax breakdown, totals and what it rectifies; duplicate marks it as a copy, and invoice.invoice.pdf gives the same page as a PDF file. */
    'invoice.invoice.document': { input: DocumentIn; output: DocumentOut };
    /** Write an Excel file of the issued invoices for the accountant, with the invoice list's search and filters, cancelled and rectifying ones included. One row per invoice and tax rate: number, date, customer, tax ID, taxable base, rate, tax and any equivalence surcharge and IRPF withholding. A full invoice that replaced a ticket names it and, with the ticket in the file, carries no amounts, so the sale adds up once. */
    'invoice.invoice.export': { input: InvoiceExportIn; output: InvoiceExportOut };
    /** Read one invoice by its number or id: issuer, recipient, lines, tax breakdown, totals and status. It also names the documents it rectifies or replaces, and those that rectify or replace it. */
    'invoice.invoice.get': { input: InvoiceGetIn; output: InvoiceOut };
    /** The rate a line of a manual invoice starts with when its rate is typed by hand: its territory's general rate, or none. It comes from the territory's own rule in Taxes, and is none when the territory has no rule of its own tax. A typed rate is declared subject, with the territory's tax: a rule of another tax (a regional one kept with another tax; the national VAT never applies in a territory with its own) or an exempt one is never proposed. */
    'invoice.invoice.line_defaults': { input: Record<string, never>; output: LineDefaultsOut };
    /** List the invoices, the last issued first, in pages of up to 100. Search by number, customer's name or tax ID, and filter by status, type, series, source, customer card, issue dates and total; invoice.invoice.export writes the same list to an Excel file. */
    'invoice.invoice.list': { input: InvoiceListIn; output: Page_InvoiceRowOut_ };
    /** Mark an issued invoice, by its id or number, as paid now. No amount changes, no payment method is kept and the till is not touched; a paid, cancelled or rectifying invoice is refused. */
    'invoice.invoice.mark_paid': { input: MarkPaidIn; output: InvoiceOut };
    /** The A4 page of an invoice, by its id or number, as HTML for its screen to frame: the very page its PDF is printed from. duplicate marks it as a copy; invoice.invoice.document gives it as a whole HTML page in the reader's language. */
    'invoice.invoice.page': { input: DocumentIn; output: DocumentPageOut };
    /** Write the PDF file of one invoice, by its id or number, for the person to keep: its A4 page with its VeriFactu QR. duplicate marks it as a copy. */
    'invoice.invoice.pdf': { input: DocumentIn; output: InvoicePdfOut };
    /** Print an invoice's A4 page, by its id or number, on the system printer, with its VeriFactu QR. Each call prints one, in the reader's language, and duplicate marks it as a copy. With no system printer for it, or its VeriFactu record unreadable, it fails and nothing is printed; waits_for_device says it is queued until a device prints it. It issues nothing. */
    'invoice.invoice.print': { input: DocumentIn; output: PaperOut };
    /** Preview the rectifying invoice that rectifying an invoice would issue now, without issuing it or taking a number. For that reason and type it gives the invoice it rectifies, its type, series, next number, date and amounts in negative. When the invoice cannot be rectified it says why; invoice.invoice.rectify issues it. */
    'invoice.invoice.rectification_preview': { input: RectificationPreviewIn; output: RectificationPreviewOut };
    /** Rectify an invoice, by its id or number, with a mandatory reason, and cancel the original. A rectifying invoice dated today in this year's RECT series negates what is left of it: type R1 by default (R2–R4 to choose; a ticket is always R5). Money is given back in Sales, not here; invoice.invoice.rectification_preview shows it before. */
    'invoice.invoice.rectify': { input: RectifyIn; output: IssueOut };
    /** Issue the rectifying invoice of a refund of the Sales app, by the refund's id: what it gave back, prorated over what is left of the sale's invoice. The refund that closes the sale takes exactly what is left and cancels the invoice; it runs by itself after every refund, and asking again issues nothing. */
    'invoice.invoice.rectify_from_refund': { input: FromRefundIn; output: IssueOut };
    /** Issue the rectifying invoice of a voided sale, by the sale's id: what is left of its ticket, negated whole. It is an R5, or an R1 if a full invoice replaced the ticket, with the void's reason; it runs by itself after every void, and asking again issues nothing. */
    'invoice.invoice.rectify_from_void': { input: FromVoidIn; output: IssueOut };
    /** The business's income in a period, before tax: its invoices and tickets, rectifying ones taken off. It also gives the tax, the total, what is still to be collected, how many were issued, the average one, the running total day by day and the change against the stretch before; amounts in cents. invoice.invoice.revenue_breakdown splits it. */
    'invoice.invoice.revenue': { input: RevenueIn; output: RevenueOut };
    /** How the business's income of a period is split, before tax, rectifying invoices taken off. It gives the last twelve months up to it, the taxable base by tax rate and the five customers with the most income; amounts in cents. invoice.invoice.revenue gives the period's totals. */
    'invoice.invoice.revenue_breakdown': { input: RevenueIn; output: RevenueBreakdownOut };
    /** Give a customer the full invoice of their ticket (by its id or number): a full invoice (F3) that replaces it, with the ticket's very figures. The ticket is not touched. It needs the customer's name, tax ID and address: what is left out comes from their customer card, and one that neither gives refuses it, so it is asked of the customer. A ticket has one full invoice: asking again answers it without issuing another. */
    'invoice.invoice.substitute': { input: SubstituteIn; output: IssueOut };
    /** What the documents of the list add up to with its same search and filters, tax included: how much was issued, how much of it is still to be collected and how much of that is overdue, each with its count. */
    'invoice.invoice.totals': { input: InvoiceFiltersIn; output: InvoiceTotalsOut };
    /** Read the issuer of the invoices: the business's legal name, tax ID and address. It also says whether it is set up (without it no document is issued) and whether it came from the ERPlora account. */
    'invoice.issuer.get': { input: Record<string, never>; output: IssuerOut };
    /** Set the issuer of the invoices: the business's legal name, tax ID, address and whether it is registered for intra-EU operations (ROI). A Spanish NIF or CIF is checked. Every document issued from now on carries it; the ones issued keep theirs. */
    'invoice.issuer.update': { input: IssuerIn; output: IssuerOut };
    /** List the numbering book: one row per number handed out, by series, year and sequence, with the number written and the invoice behind it. Search by number or series code; invoice.numbering.gaps lists the numbers missing. */
    'invoice.numbering.allocations': { input: AllocationsIn; output: Page_AllocationOut_ };
    /** List the gaps of the invoice numbering: one row per missing stretch inside a series and year. Each says the number it follows, the first missing, the next recorded and how many are missing; an empty list means the numbering is correlative. */
    'invoice.numbering.gaps': { input: GapsIn; output: Page_GapOut_ };
    /** Whether this year's invoice numbering is set up: how many ordinary (F1–F3), rectifying (R1–R5) and default series the year has. Nothing has to be done for the numbering to work: the series are created on their own with the first sale, so configured false does not mean something is left to do. A series is created by hand only to change the prefix or the format, or to continue another system's numbering, on /invoice/series before the first sale. */
    'invoice.numbering.status': { input: Record<string, never>; output: NumberingStatusOut };
    /** Set the business's payment details, only in what is sent: how a manual invoice is paid, as its customer reads it, and the IBAN it is paid to. Every manual invoice issued from now on carries them, the ones issued keep theirs, and nothing of it goes to VeriFactu. An invoice may also say its own. */
    'invoice.payment_details.update': { input: PaymentDetailsIn; output: IssuerOut };
    /** The customer's own request from their ticket's public page: issues, as the system, the full invoice that replaces the ticket the code opens. */
    'invoice.public.substitute': { input: PublicSubstituteIn; output: PublicIssueOut };
    'invoice.public.ticket': { input: PublicCodeIn; output: PublicTicketOut };
    /** Mark a draft or pending quote, by its id or number, as accepted by the customer, also once it has expired. Nothing else of it changes; invoice.quote.convert then invoices it. */
    'invoice.quote.accept': { input: QuoteDecisionIn; output: QuoteOut };
    /** The products and the services an item of a quote can take, for whoever makes quotes and issues no invoices. Each comes with its price before tax and the key and rate of its tax category. */
    'invoice.quote.catalog': { input: CatalogItemListIn; output: CatalogItemsOut };
    /** The rate and the equivalence surcharge that tax categories, by their keys, give an item of a quote on its date. Without a date, today's; none where no tax rule applies that day. */
    'invoice.quote.category_rates': { input: CategoryRatesIn; output: CategoryRatesOut };
    /** Issue a manual invoice of an accepted or partially invoiced quote, by its id or number, with what is left to invoice of it. It takes the quote's customer, contact person, notes and free blocks. Give lines to invoice only part: the quote stays partially_invoiced while something is left, else invoiced. Send only what the invoice needs and the quote lacks, as invoice.invoice.create takes it. */
    'invoice.quote.convert': { input: QuoteConvertIn; output: QuoteOut };
    /** Make a quote (an estimate, not an invoice) for a customer, by name or customer card. Its rows are items (unit price without tax, in cents), sections and notes, and the server computes the tax, closed once per rate. It takes its own number (PRE-2026-000001), never one of an invoice series, and is born a draft that becomes pending once sent. */
    'invoice.quote.create': { input: QuoteCreateIn; output: QuoteOut };
    /** Read one quote by its number or id: customer, date, validity, lines with their amounts, base, tax, total and notes. It also gives its status (and whether it expired) and who made it. */
    'invoice.quote.get': { input: QuoteRefIn; output: QuoteOut };
    /** The business's legal name, tax ID, address and payment details as its quotes print them, for whoever sees quotes and no invoices. */
    'invoice.quote.issuer': { input: Record<string, never>; output: IssuerOut };
    /** The rate a line of a quote starts with when its rate is typed by hand: the territory's general one, or none when it has no rule of its own. */
    'invoice.quote.line_defaults': { input: Record<string, never>; output: LineDefaultsOut };
    /** List the quotes, newest first: number, customer, date, validity, total and status. Search by number or customer's name and filter by status, customer card and dates; the pending filter brings the expired ones too. A pending quote was sent and waits for the customer's answer, an expired one is pending past its validity, and a partially_invoiced one has some of it left to invoice. */
    'invoice.quote.list': { input: QuoteListIn; output: Page_QuoteRowOut_ };
    /** Mark a draft quote as sent: the customer already has it, handed over in person or by other means, and it waits for their answer as pending. Only a draft can be; emailing it with invoice.quote_email.send marks it sent on its own. */
    'invoice.quote.mark_sent': { input: QuoteDecisionIn; output: QuoteOut };
    /** The A4 page of a quote, by its id or number, as HTML for its screen to frame: the very page its PDF is printed from. */
    'invoice.quote.page': { input: QuoteRefIn; output: DocumentPageOut };
    /** Write one quote, by its id or number, as a PDF file for the person to download: the A4 page of an invoice, titled quote and with its validity. */
    'invoice.quote.pdf': { input: QuoteRefIn; output: QuotePdfOut };
    /** Mark a draft or pending quote, by its id or number, as rejected by the customer, also once it has expired. Nothing else of it changes. */
    'invoice.quote.reject': { input: QuoteDecisionIn; output: QuoteOut };
    /** Change a draft or pending quote, by its id or number, only in what is sent. That is its customer, contact person, date, validity, notes, free blocks or all its rows at once: the rows given replace the old ones. Its number never changes; an accepted, rejected or invoiced quote is refused. */
    'invoice.quote.update': { input: QuoteUpdateIn; output: QuoteOut };
    /** Write the PDF file one email of a quote carried, exactly as its customer got it, for the person to keep, even if the quote changed since. invoice.quote.pdf writes the quote as it prints today. */
    'invoice.quote_email.copy': { input: QuoteEmailCopyIn; output: EmailCopyOut };
    /** List the emails one quote was sent in, newest first: to which address, when, whether the mail server took each one and, if not, why. It also gives the email on the customer's card and whom it may go to from ERPlora's address. */
    'invoice.quote_email.list': { input: QuoteEmailListIn; output: EmailListOut };
    /** Email one quote with its PDF, really and once per call; invoice.quote_email.list then says whether it left. From ERPlora's address it goes only to one of the business's people (the recipient given, or whoever asks), who forwards it; from an address of the business's own, to the address given or the one on the customer's card. A draft quote becomes pending, as sent. */
    'invoice.quote_email.send': { input: SendQuoteEmailIn; output: InvoiceEmailOut };
    /** Read this year's numbering of the quotes, apart from the invoice series: its prefix, its format and the number the next quote will carry, without using it. */
    'invoice.quote_numbering.get': { input: Record<string, never>; output: QuoteNumberingOut };
    /** The number the next quote would get with a prefix and a format still to be saved: it neither uses the number nor saves anything. */
    'invoice.quote_numbering.preview': { input: QuoteNumberingPreviewIn; output: QuoteNumberingOut };
    /** Change the numbering of the quotes (never an invoice series), only in what is sent: its prefix and its format, with {year} and {seq}. It numbers the quotes made from now on, and each new year starts at 1. */
    'invoice.quote_numbering.update': { input: QuoteNumberingIn; output: QuoteNumberingOut };
    /** Name one product of Inventory or service of Services a line points at, by its id: the card of a write of Invoicing shows it. Not an assistant tool. */
    'invoice.record.get': { input: RecordRefIn; output: BaseRecordNameOut };
    /** Name a refund of the Sales app by its id: the sale it gives back, what it gave back and the number of its rectifying invoice, if issued. */
    'invoice.refund.get': { input: RefundGetIn; output: RefundOut };
    /** Create a numbering series: code, name, type (F1–F3, R1–R5), year, prefix (the code by default), optional number format and the number its first document takes. Sales number in TICKET, FACT and RECT, so another code serves manual invoices; marking it default demotes the default series of its year. */
    'invoice.series.create': { input: SeriesCreateIn; output: SeriesOut };
    /** Read one numbering series, active or not, by its id or by its code (this year, or the year said). It gives its format, its counter, whether it is active and how it is named: as the Series screen's card titles it, with its name in the reader's language («FACT · 2026 · Invoices»). */
    'invoice.series.get': { input: SeriesPeekIn; output: SeriesDetailOut };
    /** List the numbering series, this year's first: code, name, type, year, prefix, format, the current number and the number the next document will carry. Search by code or name. */
    'invoice.series.list': { input: SeriesListIn; output: Page_SeriesOut_ };
    /** Preview the number the next document of a series will carry, written with its format, without using it. The series is named by its code (this year) or its id; it also says whether its format can still change. */
    'invoice.series.peek_next': { input: SeriesPeekIn; output: SeriesPeekOut };
    /** The number the next document of a series would get with a prefix, a format and a next number still to be saved: it neither uses the number nor saves anything. A series that already numbered a document answers its own, which a change would not move. */
    'invoice.series.preview': { input: SeriesPreviewIn; output: SeriesPeekOut };
    /** Change a numbering series, by its id: name, active, default and, only while it has numbered nothing, its prefix, its format and its next number. Code, type, year and the counter never change. */
    'invoice.series.update': { input: SeriesUpdateIn; output: SeriesOut };
    /** Make a new template of quotes and invoices, with its name. If said, its colour (#rrggbb), the free blocks and footer note new documents start with, and whether new documents start from it (only one does). */
    'invoice.template.create': { input: TemplateCreateIn; output: TemplateOut };
    /** Delete a template of quotes and invoices for good. The documents already made keep what they say and take the logo and colour of the template for new documents. */
    'invoice.template.delete': { input: TemplateRefIn; output: TemplateDeletedOut };
    /** Read one template of quotes and invoices by its id: its name, colour, logo, and the free blocks and footer note new documents start with. */
    'invoice.template.get': { input: TemplateRefIn; output: TemplateOut };
    /** List the business's templates of quotes and invoices by name: whether new documents start from it, its colour and the logo it shows. */
    'invoice.template.list': { input: Record<string, never>; output: TemplateListOut };
    /** Remove the logo of its own that a template of quotes and invoices has: its documents show the business's logo again. Nothing changes when it had none. */
    'invoice.template.logo_remove': { input: TemplateRefIn; output: TemplateOut };
    /** Give a template of quotes and invoices a logo of its own, from an image in base64: its documents show it in place of the business's logo from now on. */
    'invoice.template.logo_set': { input: TemplateLogoIn; output: TemplateOut };
    /** Change a template of quotes and invoices, only in what is sent. That is its name, colour (#rrggbb), the free blocks and footer note new documents start with, and whether new documents start from it (only one does). */
    'invoice.template.update': { input: TemplateUpdateIn; output: TemplateOut };
  }
}
