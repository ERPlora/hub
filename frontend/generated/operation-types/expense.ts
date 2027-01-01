// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface BaseCustomFieldValueIn {
  /** The field's id. */
  field_id: string;
  /** The value as text: a number, a date YYYY-MM-DD, true/false, one of a select's options, or empty to clear it. */
  value: string;
}

export interface BaseCustomFieldValueOut {
  /** The field's id. */
  field_id: string;
  /** The field's name. */
  name: string;
  /** The field's type. */
  field_type: 'text' | 'number' | 'date' | 'boolean' | 'select' | 'textarea';
  /** The choices of a select field. */
  options: string[];
  /** Whether the field is required. */
  is_required: boolean;
  /** The field's place on the record. */
  sort_order: number;
  /** The record's value; empty when unset. */
  value: string;
}

/** One of the business's people a letter from ERPlora's address may go to, who forwards it. */
export interface BaseMailRecipientOut {
  /** How the business names them. */
  name: string;
  /** Their email, the one the letter goes to. */
  email: string;
}

export interface BalanceIn {
  /** The period, on the business's calendar and by each document's issue date: this_month, last_month, this_quarter or this_year (this month by default), or a given month as YYYY-MM (2026-03), quarter as YYYY-Q1 to YYYY-Q4 (2026-Q1), half-year as YYYY-H1 or YYYY-H2 (2026-H1, the first half) or year as YYYY (2025), also past ones, or any range of dates as YYYY-MM-DD/YYYY-MM-DD (2025-07-01/2026-06-30, both days included). */
  period?: 'this_month' | 'last_month' | 'this_quarter' | 'this_year' | string;
}

export interface BalanceOut {
  /** The period, on the business's calendar and by each document's issue date: this_month, last_month, this_quarter or this_year (this month by default), or a given month as YYYY-MM (2026-03), quarter as YYYY-Q1 to YYYY-Q4 (2026-Q1), half-year as YYYY-H1 or YYYY-H2 (2026-H1, the first half) or year as YYYY (2025), also past ones, or any range of dates as YYYY-MM-DD/YYYY-MM-DD (2025-07-01/2026-06-30, both days included). */
  period: 'this_month' | 'last_month' | 'this_quarter' | 'this_year' | string;
  /** The period's first day, YYYY-MM-DD. */
  date_from: string;
  /** The period's last day, YYYY-MM-DD, included. */
  date_to: string;
  /** What was invoiced, without VAT, in cents. */
  income: number | null;
  /** The confirmed expenses, without the VAT that is deducted, in cents. */
  expenses: number | null;
  /** What the business is left with: income less expenses, in cents, its VAT already settled. */
  result: number | null;
  /** How the result has its VAT settled: the VAT to pay already taken off, or the VAT to offset already counted. */
  result_is: 'vat_due_taken_off' | 'vat_to_offset_counted' | null;
  /** The VAT charged on what was invoiced, in cents. */
  vat_output: number | null;
  /** The VAT of the confirmed invoices received, in cents. */
  vat_input: number | null;
  /** Output VAT less input VAT when it is more, an estimate of the VAT to pay, in cents; else 0. Already taken off the result. */
  vat_due: number | null;
  /** Input VAT less output VAT when it is more, the VAT left to offset, in cents; else 0. Already counted in the result. */
  vat_to_offset: number | null;
  /** What the confirmed unpaid expenses add up to, of any date, in cents. */
  payable: number | null;
  /** How many confirmed expenses are still to pay, of any date. */
  payable_count: number;
  /** How many confirmed expenses were issued in the period. */
  expense_count: number;
}

export interface BreakdownOut {
  /** The period, on the business's calendar and by each document's issue date: this_month, last_month, this_quarter or this_year (this month by default), or a given month as YYYY-MM (2026-03), quarter as YYYY-Q1 to YYYY-Q4 (2026-Q1), half-year as YYYY-H1 or YYYY-H2 (2026-H1, the first half) or year as YYYY (2025), also past ones, or any range of dates as YYYY-MM-DD/YYYY-MM-DD (2025-07-01/2026-06-30, both days included). */
  period: 'this_month' | 'last_month' | 'this_quarter' | 'this_year' | string;
  /** The period's first day, YYYY-MM-DD. */
  date_from: string;
  /** The period's last day, YYYY-MM-DD, included. */
  date_to: string;
  /** What the period spent on each category, most first. */
  categories: CategoryAmountOut[];
  /** The next due dates of the unpaid expenses, overdue first. */
  upcoming: DueOut[];
  /** The twelve months up to the period's last one, oldest first. */
  months: MonthAmountOut[];
  /** The suppliers the period spent most on, most first. */
  suppliers: SupplierAmountOut[];
}

export interface CandidateOut {
  /** The expense's id. */
  id: string;
  /** `reading`: its document is being read; `to_review`: read, waiting to be checked; `confirmed`: in the register. */
  status: 'reading' | 'to_review' | 'confirmed';
  /** Who issued it. */
  supplier_name: string;
  /** The supplier's invoice number, with its series. */
  number: string;
  /** The issue date printed on the document, YYYY-MM-DD; none until it is known. */
  issue_date: string | null;
  /** The expense's total, in cents. */
  total: number;
  /** The name of its document's file. */
  file_name: string;
}

export interface CandidatesIn {
  /** The bank charge's id. */
  id: string;
  /** A piece of the supplier's name or of the number. */
  search?: string | null;
}

export interface CandidatesOut {
  /** Up to 20, the nearest in amount first. */
  rows: CandidateOut[];
}

export interface CategoryAmountOut {
  /** What it was spent on; empty until it is given. */
  category: 'goods' | 'supplies' | 'rent' | 'services' | 'repairs' | 'insurance' | 'marketing' | 'transport' | 'bank_fees' | 'other' | '';
  /** What its expenses cost, in cents: an invoice its bases, a receipt its total. */
  amount: number | null;
  /** How many expenses it has. */
  count: number;
}

export interface ChargeExpenseOut {
  /** The expense's id. */
  id: string;
  /** How its list names it: its supplier, else the document's file. */
  title: string;
  /** `reading`: its document is being read; `to_review`: read, waiting to be checked; `confirmed`: in the register. */
  status: 'reading' | 'to_review' | 'confirmed';
  /** Who issued it. */
  supplier_name: string;
  /** The supplier's invoice number, with its series. */
  number: string;
  /** The issue date printed on the document, YYYY-MM-DD; none until it is known. */
  issue_date: string | null;
  /** The expense's total, in cents: unlike the charge's amount when it was linked by hand. */
  total: number;
  /** The name of its document's file. */
  file_name: string;
}

export interface ChargeLinkIn {
  /** The bank charge's id. */
  id: string;
  /** The expense already in Expenses that goes with the charge. */
  expense_id: string;
}

export interface ChargeListIn {
  /** Rows per page, 50 by default and 100 at most. */
  limit?: number;
  /** Rows skipped before the page: 0 for the first one. */
  offset?: number;
  /** A piece of the charge's description. */
  search?: string | null;
  /** Only the charges in this status. `missing`: it needs an invoice and has none; `matched`: tied to an expense; `not_needed`: it needs none. */
  status?: 'missing' | 'matched' | 'not_needed' | null;
  /** Only the charges of this statement, by its id. */
  statement_id?: string | null;
  /** Charged on or after this day, YYYY-MM-DD. */
  date_from?: string | null;
  /** Charged on or before this day, YYYY-MM-DD. */
  date_to?: string | null;
  /** Column to sort by. */
  sort?: 'date' | 'description' | 'amount';
  /** Sort direction. */
  dir?: 'asc' | 'desc';
}

export interface ChargeOut {
  /** The bank charge's id. */
  id: string;
  /** The day it was charged, YYYY-MM-DD. */
  date: string;
  /** What the bank statement says of it. */
  description: string;
  /** Who was paid and the bank's remarks, when the statement brings them. */
  details: string;
  /** What went out of the account, in cents. */
  amount: number;
  /** `missing`: it needs an invoice and has none; `matched`: tied to an expense; `not_needed`: it needs none. */
  status: 'missing' | 'matched' | 'not_needed';
  /** The expense it is tied to; none when it is not. */
  expense: ChargeExpenseOut | null;
  /** The charge less its expense's total, in cents, when they differ (a pair linked by hand); none when they agree. */
  difference: number | null;
  /** The id of the statement it came in. */
  statement_id: string;
  /** The file name of that statement. */
  statement_name: string;
}

export interface ChargePage {
  /** The charges of the page. */
  rows: ChargeOut[];
  /** How many rows match, over every page. */
  total: number;
  /** The rows per page asked for. */
  limit: number;
  /** The rows skipped before the page. */
  offset: number;
}

export interface ChargeRefIn {
  /** The bank charge's id. */
  id: string;
}

export interface ChargeSummaryIn {
  /** Charged on or after this day, YYYY-MM-DD. */
  date_from?: string | null;
  /** Charged on or before this day, YYYY-MM-DD. */
  date_to?: string | null;
}

export interface ChargeSummaryOut {
  /** How many statements are uploaded: with none, there is nothing to tell. */
  statements: number;
  /** How many charges of the dates have no invoice and need one. */
  missing: number;
  /** What those charges add up to, in cents. */
  missing_amount: number | null;
  /** The charges of the dates less the totals of the expenses they go with, in cents. */
  difference: number | null;
}

export interface ChargeUploadIn {
  /** The file's name, as it was on the device. */
  name: string;
  /** The file in base64, 25 MB at most; from the chat, the name of the one the person attached. */
  content_base64: string;
  /** The bank charge's id. */
  id: string;
}

export interface ChargeUploadOut {
  /** The charge, tied to the expense of the document. */
  charge: ChargeOut;
  /** True when the document was uploaded already and its expense is tied as it is. */
  existing: boolean;
}

export interface ConfirmIn {
  /** The expense's id. */
  id: string;
  /** True when the person said it is not a duplicate of a similar one. */
  other_invoice?: boolean;
}

export interface DiscardedOut {
  /** The id of the expense deleted. */
  id: string;
}

export interface DocumentOut {
  /** The document's file name, as it was uploaded. */
  name: string;
  /** Its media type: «application/pdf», «image/jpeg»… */
  content_type: string;
  /** Bytes. */
  size: number;
}

export interface DueCountOut {
  /** How many. */
  count: number;
  /** Of them, how many are past their due date. */
  overdue: number;
  /** The oldest due date among them. */
  earliest: string | null;
}

export interface DueOut {
  /** The expense's id. */
  id: string;
  /** Who issued it. */
  supplier_name: string;
  /** The supplier's invoice number, with its series. */
  number: string;
  /** The day it falls due, YYYY-MM-DD. */
  due_date: string;
  /** What is to be paid, tax included, in cents. */
  total: number | null;
  /** True when its due date has passed. */
  overdue: boolean;
}

export interface DuplicateOut {
  /** The id of the expense it may repeat. */
  id: string;
  /** `reading`: its document is being read; `to_review`: read, waiting to be checked; `confirmed`: in the register. */
  status: 'reading' | 'to_review' | 'confirmed';
  /** Who issued it. */
  supplier_name: string;
  /** The supplier's invoice number, with its series. */
  number: string;
  /** The issue date printed on the document, YYYY-MM-DD; none until it is known. */
  issue_date: string | null;
  /** In cents. */
  total: number;
}

export interface ExpenseFileIn {
  /** The expense's id. */
  id: string;
  /** Shown in the page rather than downloaded, when its type can be shown. */
  inline?: boolean;
  /** Whether the answer carries the document itself; false, only for the page that streams it. */
  content?: boolean;
}

export interface ExpenseFileOut {
  /** The document's file name, as it was uploaded. */
  name: string;
  /** Its media type: «application/pdf», «image/jpeg»… */
  content_type: string;
  /** Bytes. */
  size: number;
  /** How the page shows it, as Files does: «image», «pdf»… or «» when it is downloaded. */
  preview: 'image' | 'pdf' | 'text' | 'table' | 'json' | 'audio' | 'video' | '';
  /** Where the document is kept in the business's file store. */
  key: string;
  /** The name it is downloaded with. */
  filename: string;
  /** The document, in base64. */
  content_base64: string;
}

/** The list's search and filters without its status: what its figures add up. */
export interface ExpenseFiltersIn {
  /** A piece of the supplier's name, tax ID or number. */
  search?: string | null;
  /** Only the invoices or only the receipts. */
  kind?: 'invoice' | 'receipt' | null;
  /** Only the expenses of this category. */
  category?: 'goods' | 'supplies' | 'rent' | 'services' | 'repairs' | 'insurance' | 'marketing' | 'transport' | 'bank_fees' | 'other' | null;
  /** True: only the paid ones; false: only those still to pay. */
  paid?: boolean | null;
  /** Only the expenses of this supplier, by its id. */
  supplier_id?: string | null;
  /** Issued on or after this day, YYYY-MM-DD. */
  date_from?: string | null;
  /** Issued on or before this day, YYYY-MM-DD. */
  date_to?: string | null;
  /** True: only the documents read with no invoice datum found; false: the others. */
  no_data?: boolean | null;
}

export interface ExpenseListIn {
  /** Rows per page, 50 by default and 100 at most. */
  limit?: number;
  /** Rows skipped before the page: 0 for the first one. */
  offset?: number;
  /** A piece of the supplier's name, tax ID or number. */
  search?: string | null;
  /** Only the invoices or only the receipts. */
  kind?: 'invoice' | 'receipt' | null;
  /** Only the expenses of this category. */
  category?: 'goods' | 'supplies' | 'rent' | 'services' | 'repairs' | 'insurance' | 'marketing' | 'transport' | 'bank_fees' | 'other' | null;
  /** True: only the paid ones; false: only those still to pay. */
  paid?: boolean | null;
  /** Only the expenses of this supplier, by its id. */
  supplier_id?: string | null;
  /** Issued on or after this day, YYYY-MM-DD. */
  date_from?: string | null;
  /** Issued on or before this day, YYYY-MM-DD. */
  date_to?: string | null;
  /** True: only the documents read with no invoice datum found; false: the others. */
  no_data?: boolean | null;
  /** `reading`, `to_review` or `confirmed`; or `unpaid`, the confirmed ones still to pay, of any date, and `overdue`, those of them past their due date. */
  status?: 'reading' | 'to_review' | 'confirmed' | 'unpaid' | 'overdue' | null;
  /** Column to sort by; created_at is when it arrived. */
  sort?: 'created_at' | 'supplier_name' | 'number' | 'issue_date' | 'total' | 'status' | 'paid';
  /** Sort direction. */
  dir?: 'asc' | 'desc';
}

export interface ExpenseOut {
  /** The expense's id. */
  id: string;
  /** How its list names it: its supplier, else the document's file. */
  title: string;
  /** `reading`: its document is being read; `to_review`: read, waiting to be checked; `confirmed`: in the register. */
  status: 'reading' | 'to_review' | 'confirmed';
  /** `invoice` (a full invoice) or `receipt` (a till receipt). */
  kind: 'invoice' | 'receipt';
  /** Who issued it, as printed; empty until it is read. */
  supplier_name: string;
  /** The supplier's tax ID, as printed. */
  supplier_tax_id: string;
  /** The supplier's invoice number, with its series. */
  number: string;
  /** The issue date printed on the document, YYYY-MM-DD; none until it is known. */
  issue_date: string | null;
  /** In cents: the bases of its VAT lines, added up. */
  base: number;
  /** In cents: the VAT of its VAT lines, added up. */
  vat: number;
  /** In cents. */
  total: number;
  /** What it was spent on; empty until it is given. */
  category: 'goods' | 'supplies' | 'rent' | 'services' | 'repairs' | 'insurance' | 'marketing' | 'transport' | 'bank_fees' | 'other' | '';
  /** Whether it is paid. */
  paid: boolean;
  /** The day it falls due, YYYY-MM-DD; none when it has none. */
  due_date: string | null;
  /** The year of its register entry; none until it is confirmed. */
  registry_year: number | null;
  /** Its number in that year's register; none until it is confirmed. */
  registry_number: number | null;
  /** Its register entry as year-number (2027-1); empty until it is confirmed. */
  registry: string;
  /** Why its document was not read: `quota` (the month's readings used up), `unsupported` (not a PDF or an image), `too_large`, `unreadable` (damaged, or nothing read), `unavailable` (no answer); empty when it was. */
  reading_failure: 'quota' | 'unsupported' | 'too_large' | 'unreadable' | 'unavailable' | '';
  /** True when it looks like another expense already there. */
  possible_duplicate: boolean;
  /** Read without a failure and no invoice datum found in the document. */
  no_data: boolean;
  /** The name of its document's file, as it was uploaded. */
  file_name: string;
  /** When it arrived (ISO 8601, with its offset). */
  created_at: string;
  /** When it was last changed (ISO 8601, with its offset). */
  updated_at: string;
  /** The supplier's card, once it is filed. */
  supplier: SupplierRefOut | null;
  /** One row per VAT rate: its base, rate and VAT, in cents. */
  vat_breakdown: TaxLineOut[];
  /** The income tax withheld, in percent; none without withholding. */
  withholding_rate: string | null;
  /** In cents. */
  withholding_amount: number;
  /** The expenses already there it may repeat. */
  duplicates: DuplicateOut[];
  /** The PDF or photo it was read from. */
  document: DocumentOut;
  /** When it was confirmed (ISO 8601, with its offset); none before. */
  confirmed_at: string | null;
  /** The charge of the bank statement it goes with, if any. */
  bank_charge: PaidInBankOut | null;
  /** The document's currency when it is not the business's: its amounts are written in the business's. */
  document_currency: string;
}

/** The expense by its id; only the data sent change, and a date or a rate sent empty is cleared. */
export interface ExpensePatchIn {
  /** `invoice` (a full invoice) or `receipt` (a till receipt). */
  kind?: 'invoice' | 'receipt' | null;
  /** Who issued it, as printed. */
  supplier_name?: string | null;
  /** The supplier's tax ID, as printed. */
  supplier_tax_id?: string | null;
  /** The supplier's invoice number, with its series. */
  number?: string | null;
  /** The issue date printed on it, YYYY-MM-DD. */
  issue_date?: string | null;
  /** One row per VAT rate. */
  vat_breakdown?: TaxLineIn[] | null;
  /** The income tax withheld, in percent. */
  withholding_rate?: number | string | null;
  /** The income tax withheld, in cents. */
  withholding_amount?: number | null;
  /** What is to be paid, in cents; with tax lines, it is worked out from them. */
  total?: number | null;
  /** What it was spent on. */
  category?: 'goods' | 'supplies' | 'rent' | 'services' | 'repairs' | 'insurance' | 'marketing' | 'transport' | 'bank_fees' | 'other' | null;
  /** Whether it is paid already. */
  paid?: boolean | null;
  /** The day it falls due, YYYY-MM-DD. */
  due_date?: string | null;
  /** The expense's id. */
  id: string;
}

export interface ExpenseRefIn {
  /** The expense's id. */
  id: string;
}

export interface ExpenseRowOut {
  /** The expense's id. */
  id: string;
  /** How its list names it: its supplier, else the document's file. */
  title: string;
  /** `reading`: its document is being read; `to_review`: read, waiting to be checked; `confirmed`: in the register. */
  status: 'reading' | 'to_review' | 'confirmed';
  /** `invoice` (a full invoice) or `receipt` (a till receipt). */
  kind: 'invoice' | 'receipt';
  /** Who issued it, as printed; empty until it is read. */
  supplier_name: string;
  /** The supplier's tax ID, as printed. */
  supplier_tax_id: string;
  /** The supplier's invoice number, with its series. */
  number: string;
  /** The issue date printed on the document, YYYY-MM-DD; none until it is known. */
  issue_date: string | null;
  /** In cents: the bases of its VAT lines, added up. */
  base: number;
  /** In cents: the VAT of its VAT lines, added up. */
  vat: number;
  /** In cents. */
  total: number;
  /** What it was spent on; empty until it is given. */
  category: 'goods' | 'supplies' | 'rent' | 'services' | 'repairs' | 'insurance' | 'marketing' | 'transport' | 'bank_fees' | 'other' | '';
  /** Whether it is paid. */
  paid: boolean;
  /** The day it falls due, YYYY-MM-DD; none when it has none. */
  due_date: string | null;
  /** The year of its register entry; none until it is confirmed. */
  registry_year: number | null;
  /** Its number in that year's register; none until it is confirmed. */
  registry_number: number | null;
  /** Its register entry as year-number (2027-1); empty until it is confirmed. */
  registry: string;
  /** Why its document was not read: `quota` (the month's readings used up), `unsupported` (not a PDF or an image), `too_large`, `unreadable` (damaged, or nothing read), `unavailable` (no answer); empty when it was. */
  reading_failure: 'quota' | 'unsupported' | 'too_large' | 'unreadable' | 'unavailable' | '';
  /** True when it looks like another expense already there. */
  possible_duplicate: boolean;
  /** Read without a failure and no invoice datum found in the document. */
  no_data: boolean;
  /** The name of its document's file, as it was uploaded. */
  file_name: string;
  /** When it arrived (ISO 8601, with its offset). */
  created_at: string;
  /** When it was last changed (ISO 8601, with its offset). */
  updated_at: string;
}

export interface ExpenseStatusOut {
  id: string;
  /** Where the expense is; none once it no longer exists (discarded). */
  status: 'reading' | 'to_review' | 'confirmed' | null;
}

export interface ExpenseStatusesIn {
  /** The expenses to follow. */
  ids: string[];
}

export interface ExpenseStatusesOut {
  rows: ExpenseStatusOut[];
}

export interface ExpenseTotalsOut {
  /** What the confirmed expenses add up to, tax included, in cents. */
  spent_amount: number | null;
  /** How many confirmed expenses are added up. */
  spent_count: number;
  /** What is still to pay of them, in cents. */
  unpaid_amount: number | null;
  /** How many of them are still to pay. */
  unpaid_count: number;
  /** Of what is still to pay, what is past its due date, in cents. */
  overdue_amount: number | null;
  /** How many of them are past their due date. */
  overdue_count: number;
}

export interface ExpenseUploadIn {
  /** The file's name, as it was on the device. */
  name: string;
  /** The file in base64, 25 MB at most; from the chat, the name of the one the person attached. */
  content_base64: string;
}

export interface ExpenseUploadOut {
  expense: ExpenseOut;
  /** True when the same file was an expense already: that one is given, nothing new. */
  existing: boolean;
}

export interface FolderFileOut {
  /** Its path in the folder. */
  path: string;
  /** Its name, by issue date, supplier and number. */
  name: string;
  /** Bytes. */
  size: number;
  /** When its expense was last changed (ISO 8601, with its offset). */
  modified: string | null;
  /** Its media type: «application/pdf», «image/jpeg»… */
  content_type: string;
  /** How the page shows it: «image», «pdf»… or «» when it is downloaded. */
  preview: 'image' | 'pdf' | 'text' | 'table' | 'json' | 'audio' | 'video' | '';
  /** The screen that shows its expense. */
  opens: string;
  /** How to read its bytes. */
  read: ReadOut;
}

export interface FolderIn {
  /** A folder of the expenses' documents, «2026/invoices». */
  folder?: string;
}

export interface FolderNodeOut {
  /** Its path, the one to ask for: «2026» or «2026/invoices». */
  path: string;
  /** Its name as the screen shows it, in the reader's language. */
  name: string;
  /** The folders in it. */
  children: FolderNodeOut[];
}

export interface FolderOut {
  /** Every folder: one per year of issue, with its kinds. */
  folders: FolderNodeOut[];
  /** The documents of the folder asked for, by issue date. */
  files: FolderFileOut[];
}

export interface LastSendOut {
  /** The first day of the period sent, YYYY-MM-DD. */
  period_from: string;
  /** The last day of the period sent, YYYY-MM-DD, included. */
  period_to: string;
  /** One per address it went to. */
  emails: PeriodEmailOut[];
}

export interface MonthAmountOut {
  /** The first day of the month. */
  month: string;
  /** What the month's confirmed expenses cost, in cents. */
  amount: number | null;
}

export interface NextSendOut {
  /** The day it goes, YYYY-MM-DD. */
  on: string;
  /** The first day of the period it lists, YYYY-MM-DD. */
  period_from: string;
  /** The last day of the period it lists, YYYY-MM-DD, included. */
  period_to: string;
}

export interface Page_ExpenseRowOut_ {
  /** The rows of the page. */
  rows: ExpenseRowOut[];
  /** How many rows match, over every page. */
  total: number;
  /** The rows per page asked for. */
  limit: number;
  /** The rows skipped before the page. */
  offset: number;
}

export interface Page_SupplierListRow_ {
  /** The rows of the page. */
  rows: SupplierListRow[];
  /** How many rows match, over every page. */
  total: number;
  /** The rows per page asked for. */
  limit: number;
  /** The rows skipped before the page. */
  offset: number;
}

export interface PaidInBankOut {
  /** The day of the bank charge, YYYY-MM-DD. */
  date: string;
  /** What the bank statement says of the charge. */
  description: string;
}

export interface PayableOut {
  /** What the confirmed unpaid expenses add up to, of any date, in cents. */
  payable: number | null;
  /** How many confirmed expenses are still to pay. */
  payable_count: number;
  /** The next due dates of the unpaid expenses, overdue first. */
  upcoming: DueOut[];
}

export interface PeriodEmailOut {
  /** The email it went to. */
  to_address: string;
  /** `queued` (waits to go), `sending`, `sent` or `failed`. */
  status: 'queued' | 'sending' | 'sent' | 'failed';
  /** Why it did not go: `refused` (the address takes no mail), `unavailable` (the mail server did not answer), `no_reply` (no owner's email for the replies), `not_built` (the listing could not be made), `unconfirmed` (it stopped while sending), `not_a_member` (no longer anyone's of the business), `password_rejected` or `signed_out` (the business's own address no longer lets it in); empty when it went or waits. */
  failure: 'refused' | 'unavailable' | 'no_reply' | 'not_built' | 'unconfirmed' | 'not_a_member' | 'password_rejected' | 'signed_out' | '';
}

/** The read that gives a document's bytes, and what it takes. */
export interface ReadOut {
  /** The operation that gives the bytes: «expense.expense.file». */
  operation: string;
  /** What it takes: the expense's id. */
  params: Record<string, string>;
}

export interface SettingsOut {
  /** Whether each period's listing of expenses is emailed to the accountant. */
  send_enabled: boolean;
  /** The emails the listing goes to. */
  send_to: string[];
  /** The business's own address the listing leaves from; empty: ERPlora's. */
  send_from: string;
  /** `month` or `quarter`: it goes on the 1st after each one ends. */
  send_every: 'month' | 'quarter';
  /** Whether the bell shows the unpaid expenses falling due. */
  remind_enabled: boolean;
  /** How many days before the due date the reminder starts. */
  remind_days: number;
  /** None while the factory values apply. */
  updated_at: string | null;
  /** When the next listing goes, and of which period. */
  next_send: NextSendOut | null;
  /** The latest period sent, and how each of its emails ended. */
  last_send: LastSendOut | null;
  /** With the reminder on, the unpaid expenses it reminds of now. */
  due: DueCountOut | null;
  /** Whom the reader may choose for send_to from ERPlora's address. */
  recipients: BaseMailRecipientOut[];
  /** The business's own addresses the reader may choose for send_from. */
  senders: string[];
}

export interface SettingsPatchIn {
  /** Email the accountant each period's listing of expenses. */
  send_enabled?: boolean | null;
  /** The emails the listing goes to. From ERPlora's address, people of the business, the recipients its settings give; from an address of the business's own (send_from), any, such as the accountancy firm's. */
  send_to?: string[] | null;
  /** An address of the business's own the listing leaves from, one of the senders its settings give; empty: ERPlora sends it on the business's behalf. */
  send_from?: string | null;
  /** Every month or every quarter, on the 1st after it ends. */
  send_every?: 'month' | 'quarter' | null;
  /** Show in the bell the unpaid expenses falling due. */
  remind_enabled?: boolean | null;
  /** How many days before the due date. */
  remind_days?: number | null;
}

export interface StatementDeletedOut {
  /** The id of the statement deleted. */
  id: string;
}

export interface StatementImportIn {
  /** The statement file's name, as it was on the device. */
  name: string;
  /** The statement's charges. */
  rows: StatementRowIn[];
}

export interface StatementImportOut {
  /** None when every charge was there already. */
  statement: StatementOut | null;
  /** How many charges were kept. */
  added: number;
  /** How many were there already and were not kept twice. */
  already: number;
}

export interface StatementListIn {
  /** Rows per page, 50 by default and 100 at most. */
  limit?: number;
  /** Rows skipped before the page: 0 for the first one. */
  offset?: number;
  /** Column to sort by; created_at is when it was uploaded. */
  sort?: 'created_at' | 'file_name' | 'period_from' | 'charges_read';
  /** Sort direction. */
  dir?: 'asc' | 'desc';
}

export interface StatementOut {
  /** The statement's id. */
  id: string;
  /** The name of the statement's file, as it was uploaded. */
  file_name: string;
  /** `read`: its charges are kept (a spreadsheet arrives so); `reading`: a PDF or a photo still being read; `not_read`: it could not be read. */
  status: 'reading' | 'read' | 'not_read';
  /** Why it was not read: `quota` (the month's readings used up), `unsupported`, `too_large`, `unreadable`, `unavailable` (no answer), `cut` (the reading came back cut short) or `empty` (no charges found); empty when it was. */
  reading_failure: 'quota' | 'unsupported' | 'too_large' | 'unreadable' | 'unavailable' | 'cut' | 'empty' | '';
  /** How many charges were read from it, those already there included. */
  charges_read: number;
  /** The day of its first charge, YYYY-MM-DD; none until it is read. */
  period_from: string | null;
  /** The day of its last charge, YYYY-MM-DD; none until it is read. */
  period_to: string | null;
  /** When it was uploaded (ISO 8601, with its offset). */
  created_at: string;
}

export interface StatementPage {
  /** The statements of the page. */
  rows: StatementOut[];
  /** How many rows match, over every page. */
  total: number;
  /** The rows per page asked for. */
  limit: number;
  /** The rows skipped before the page. */
  offset: number;
}

export interface StatementRefIn {
  /** The statement's id. */
  id: string;
}

export interface StatementRowIn {
  /** The day it was charged, YYYY-MM-DD. */
  date: string;
  /** What the bank statement says of it. */
  description?: string;
  /** Who was paid and the bank's remarks. */
  details?: string;
  /** What went out of the account, in cents. */
  amount: number;
}

export interface StatementUploadOut {
  /** The statement uploaded; a new one is `reading` until its charges are read. */
  statement: StatementOut;
  /** True when the same file was uploaded already and its statement is given as it is. */
  existing: boolean;
}

export interface SupplierAmountOut {
  /** The supplier's id. */
  id: string;
  /** The supplier's name. */
  name: string;
  /** What its expenses of the period cost, in cents. */
  amount: number | null;
  /** How many expenses of the period it issued. */
  count: number;
}

/** One supplier, with the business's own fields. */
export interface SupplierDetailOut {
  /** The supplier's id. */
  id: string;
  /** The supplier's name. */
  name: string;
  /** The supplier's tax ID; empty when it has none. */
  tax_id: string;
  /** How many expenses it has, whatever their status. */
  expense_count: number;
  /** When its card was filed (ISO 8601, with its offset). */
  created_at: string;
  /** When it was last changed (ISO 8601, with its offset). */
  updated_at: string;
  /** The active custom fields with its values. */
  custom_fields: BaseCustomFieldValueOut[];
}

export interface SupplierListIn {
  /** Only records with these values in the custom fields that are a choice or a yes or no, each as <field id>:<value> (an option, true or false); the ids are in base.record_field.list. */
  field_filters?: string[];
  /** Rows per page, 50 by default and 100 at most. */
  limit?: number;
  /** Rows skipped before the page: 0 for the first one. */
  offset?: number;
  /** A piece of the name, the tax ID or a text custom field. */
  search?: string | null;
  /** Column to sort by. */
  sort?: 'name' | 'tax_id' | 'expense_count';
  /** Sort direction. */
  dir?: 'asc' | 'desc';
}

/** A supplier as the list shows it, with its custom fields for the download. */
export interface SupplierListRow {
  /** The supplier's id. */
  id: string;
  /** The supplier's name. */
  name: string;
  /** The supplier's tax ID; empty when it has none. */
  tax_id: string;
  /** How many expenses it has, whatever their status. */
  expense_count: number;
  /** When its card was filed (ISO 8601, with its offset). */
  created_at: string;
  /** When it was last changed (ISO 8601, with its offset). */
  updated_at: string;
  /** Its value in each active custom field that has one, by the field's id. */
  field_values: Record<string, string>;
}

export interface SupplierPatchIn {
  /** The supplier's id. */
  id: string;
  /** The supplier's new name. */
  name?: string | null;
  /** Its new tax ID; empty clears it. */
  tax_id?: string | null;
  /** The custom fields' values; the ones not sent stay as they are. When sent, every required field must end up with a value. */
  field_values?: BaseCustomFieldValueIn[] | null;
}

export interface SupplierRefIn {
  /** The supplier's id. */
  id: string;
}

export interface SupplierRefOut {
  /** The supplier's id. */
  id: string;
  /** The supplier's name. */
  name: string;
  /** The supplier's tax ID; empty when it has none. */
  tax_id: string;
}

export interface TaxLineIn {
  /** The taxable base, in cents; left empty (null), the answer asks to fill it in. */
  base: number | null;
  /** The VAT rate, in percent. */
  rate: number | string;
  /** The VAT of the base, in cents, as the document says it; left empty (null), the answer asks to fill it in. */
  tax: number | null;
}

export interface TaxLineOut {
  /** The taxable base, in cents. */
  base: number;
  /** The VAT rate, in percent. */
  rate: string;
  /** The VAT of the base, in cents, as the document says it. */
  tax: number;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** How the confirmed expenses of a period split, in cents: by category, by the five suppliers with the most and by month over the year up to it. It also brings the next due dates of the unpaid expenses, overdue first, whatever the period. The period, this month by default, counts each document by its issue date; the totals and the result are expense.balance.summary. The amounts are null for whoever may not see the business's totals. */
    'expense.balance.breakdown': { input: BalanceIn; output: BreakdownOut };
    /** What the business owes its suppliers today, whatever the date of each bill: the total in cents, how many bills they are, and the next due dates, overdue first. It takes no period, unlike the summary of a period's income and expenses; the amounts are null for whoever may not see the business's totals. */
    'expense.balance.payable': { input: Record<string, never>; output: PayableOut };
    /** Income and expenses of a period, in cents: income and confirmed expenses without VAT, the result, the VAT to pay or to offset and what is owed today. The period, this month by default, counts each document by its issue date. A received invoice costs its bases, as its VAT is deducted, and a receipt its whole total. The result is income less expenses with the VAT to pay already taken off, or the VAT to offset already counted. The split by category, month and supplier is expense.balance.breakdown. The amounts are null for whoever may not see the business's totals. */
    'expense.balance.summary': { input: BalanceIn; output: BalanceOut };
    /** The expenses a bank debit can be tied to, by the debit's id: the 20 nearest in amount and, for the same amount, in issue date. Only expenses to review or confirmed that go with no debit yet and were not let go of for this one; searched by supplier or number. expense.charge.link ties the one chosen. */
    'expense.charge.candidates': { input: CandidatesIn; output: CandidatesOut };
    /** Ties a bank debit to an expense already kept, by both ids, when they were not paired on their own; the expense counts as paid. expense.charge.candidates lists the expenses that fit, and one tied to another debit is refused. */
    'expense.charge.link': { input: ChargeLinkIn; output: ChargeOut };
    /** The bank debits of the uploaded statements, a page at a time, newest first: day, what the bank says, to whom, the amount in cents and its invoice. Each one's status is `missing` (it needs an invoice and has none), `matched` (tied to an expense, which comes with it) or `not_needed` (a fee, a tax, a payroll). Filtered by that status, a statement or dates, and searched in the bank's words. */
    'expense.charge.list': { input: ChargeListIn; output: ChargePage };
    /** Takes back that a bank debit, by its id, needs no invoice: it is matched with the expenses again and, with none that fits, its invoice is missing. */
    'expense.charge.mark_needed': { input: ChargeRefIn; output: ChargeOut };
    /** Marks a bank debit, by its id, as needing no invoice: a bank fee, a tax, a payroll or a transfer. If it was tied to an expense it lets go of it, and an expense only the debit had marked as paid is to pay again. */
    'expense.charge.mark_not_needed': { input: ChargeRefIn; output: ChargeOut };
    /** How many bank debits lack their invoice and what they add up to, in cents, between two dates or of any. It also gives how far the debits are from the totals of the expenses tied to them, and how many statements are uploaded. The amounts are null for whoever may not see the business's totals. */
    'expense.charge.summary': { input: ChargeSummaryIn; output: ChargeSummaryOut };
    /** Lets go of the expense tied to a bank debit, by the debit's id, because it is not its own: that expense is never offered for the debit again. The expense stays, to pay again if only the debit had marked it as paid, and the debit is matched with the other expenses. */
    'expense.charge.unmatch': { input: ChargeRefIn; output: ChargeOut };
    /** Adds the invoice of a bank debit from its PDF or its photo, by the debit's id: it becomes an expense, already paid and tied to that debit, read to be reviewed. The same file again ties the expense it already is. */
    'expense.charge.upload_invoice': { input: ChargeUploadIn; output: ChargeUploadOut };
    /** Confirms a reviewed invoice or receipt, by its id: it gets its place in the year's register and from then on counts. The card of who issued it is filed among the suppliers. One that looks like an expense already there is refused unless other_invoice is true, as it is a different one; one still being read or missing a required datum is refused too, and one already confirmed stays as it is. */
    'expense.expense.confirm': { input: ConfirmIn; output: ExpenseOut };
    /** Deletes a received invoice or receipt not yet confirmed, by its id, with its document: for a duplicate or a document that is not an expense. A confirmed one is refused, as it is corrected instead. It cannot be undone. */
    'expense.expense.discard': { input: ExpenseRefIn; output: DiscardedOut };
    /** The document of an expense, by its id: the PDF or the photo kept with it, in base64, with its name, type and size. Its route streams the bytes themselves unless only JSON is accepted. */
    'expense.expense.file': { input: ExpenseFileIn; output: ExpenseFileOut };
    /** One received invoice or receipt, by its id, with what its list shows plus its VAT breakdown per rate, withholding and document. It also gives its place in the register once confirmed, why it could not be read, the bank debit it goes with and the expenses it may repeat. */
    'expense.expense.get': { input: ExpenseRefIn; output: ExpenseOut };
    /** The invoices and receipts the business received, a page at a time, newest first unless sorted by another column. Each row has who issued it, its date, base, VAT and total in cents, category, status and whether it is paid; searched and filtered by supplier, dates, kind, category, status or payment. What a search adds up to is expense.expense.totals. */
    'expense.expense.list': { input: ExpenseListIn; output: Page_ExpenseRowOut_ };
    /** Marks a received invoice or receipt as paid, by its id: it no longer counts as owed to the supplier. One already paid stays as it is, and one still being read is refused. */
    'expense.expense.mark_paid': { input: ExpenseRefIn; output: ExpenseOut };
    /** How far the reading of some expenses has got, by their ids: `reading`, `to_review` or `confirmed`, and none for one that no longer exists. */
    'expense.expense.statuses': { input: ExpenseStatusesIn; output: ExpenseStatusesOut };
    /** What the expenses of a search add up to, in cents: the confirmed ones, those of them still to pay and those overdue, and how many each is; searched and filtered as the list of expenses. */
    'expense.expense.totals': { input: ExpenseFiltersIn; output: ExpenseTotalsOut };
    /** Changes a received invoice or receipt by its id, only in the data sent; a date or a rate sent empty is cleared. With a VAT breakdown (per rate, its base, rate and VAT in cents) the total is worked out from it. One still being read is refused, and a confirmed one keeps its place in the register. */
    'expense.expense.update': { input: ExpensePatchIn; output: ExpenseOut };
    /** Adds to the expenses an invoice or a receipt the business received, from its PDF or its photo: it is read apart and waits to be reviewed. The same file again gives the expense it already is. */
    'expense.expense.upload': { input: ExpenseUploadIn; output: ExpenseUploadOut };
    /** The documents of the confirmed expenses as Files keeps them: a folder per year of issue, each with one for invoices and one for receipts. It gives the whole tree and the documents of the invoices or receipts folder asked for («2026/invoices»), by issue date and named by date, supplier and number; a folder that no longer exists is refused. */
    'expense.folder.list': { input: FolderIn; output: FolderOut };
    /** Reads the document of an expense again, by its id, when its first reading failed as `unavailable` (no answer) or `quota` (the month's readings used up). Any other expense is refused: it is filled in by hand. */
    'expense.reading.retry': { input: ExpenseRefIn; output: ExpenseOut };
    /** The settings of Expenses: the listing of each period emailed to the accountant and the reminder of the bills falling due. It gives whether the listing is sent, to whom, from which address, how often, when the next one goes and how the last one ended; and whether the reminder is on, how many days before and what it reminds of now. */
    'expense.settings.get': { input: Record<string, never>; output: SettingsOut };
    /** Changes the settings of Expenses, only in the fields sent: the listing emailed each month or quarter to the accountant and the reminder of the bills to pay. Turning the listing on needs at least one email; from ERPlora's address it goes only to people of the business, from the business's own address to anyone. It answers the settings as expense.settings.get gives them. */
    'expense.settings.update': { input: SettingsPatchIn; output: SettingsOut };
    /** Deletes a bank statement, by its id, with every debit it brought; it cannot be undone. Its expenses stay, but those only its debits had marked as paid are to pay again, and they are free for the debits of other statements. */
    'expense.statement.delete': { input: StatementRefIn; output: StatementDeletedOut };
    /** Keeps the debits of a bank statement given row by row, with a name for the statement: each one's day, what the bank says and the amount that went out, in cents. Only money that went out, above zero; a debit already there (same day, description and amount) is not kept twice, and the new ones are matched with the expenses. A statement in PDF or a photo goes to expense.statement.upload. */
    'expense.statement.import': { input: StatementImportIn; output: StatementImportOut };
    /** The bank statements uploaded, newest first, a page at a time: each one's file, how many debits were read from it and of which days. It also tells whether a PDF or a photo is still being read, or why it could not be read. */
    'expense.statement.list': { input: StatementListIn; output: StatementPage };
    /** Uploads a bank statement from its PDF or its photo: its debits are read apart and matched with the expenses. The same file again gives the statement it already is; the rows of an Excel or a CSV go to expense.statement.import. */
    'expense.statement.upload': { input: ExpenseUploadIn; output: StatementUploadOut };
    /** One supplier, by its id: its name, its tax ID, how many expenses it has and its custom fields. */
    'expense.supplier.get': { input: SupplierRefIn; output: SupplierDetailOut };
    /** The suppliers whose invoices or receipts the business received, a page at a time, by name unless sorted otherwise. Each comes with its tax ID and how many expenses it has; searched by a piece of the name or the tax ID. */
    'expense.supplier.list': { input: SupplierListIn; output: Page_SupplierListRow_ };
    /** Changes a supplier's name, tax ID or custom fields, by its id, only in what is sent; the tax ID is kept in capitals. A tax ID another supplier already has is refused. */
    'expense.supplier.update': { input: SupplierPatchIn; output: SupplierDetailOut };
  }
}
