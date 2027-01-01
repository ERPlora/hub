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
  date_from: string;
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
  payable_count: number;
  expense_count: number;
}

export interface BreakdownOut {
  /** The period, on the business's calendar and by each document's issue date: this_month, last_month, this_quarter or this_year (this month by default), or a given month as YYYY-MM (2026-03), quarter as YYYY-Q1 to YYYY-Q4 (2026-Q1), half-year as YYYY-H1 or YYYY-H2 (2026-H1, the first half) or year as YYYY (2025), also past ones, or any range of dates as YYYY-MM-DD/YYYY-MM-DD (2025-07-01/2026-06-30, both days included). */
  period: 'this_month' | 'last_month' | 'this_quarter' | 'this_year' | string;
  date_from: string;
  date_to: string;
  categories: CategoryAmountOut[];
  upcoming: DueOut[];
  /** The twelve months up to the period's last one, oldest first. */
  months: MonthAmountOut[];
  /** The suppliers the period spent most on, most first. */
  suppliers: SupplierAmountOut[];
}

export interface CandidateOut {
  id: string;
  status: 'reading' | 'to_review' | 'confirmed';
  supplier_name: string;
  number: string;
  issue_date: string | null;
  /** The expense's total, in cents. */
  total: number;
  file_name: string;
}

export interface CandidatesIn {
  id: string;
  /** A piece of the supplier's name or of the number. */
  search?: string | null;
}

export interface CandidatesOut {
  rows: CandidateOut[];
}

export interface CategoryAmountOut {
  category: 'goods' | 'supplies' | 'rent' | 'services' | 'repairs' | 'insurance' | 'marketing' | 'transport' | 'bank_fees' | 'other' | '';
  /** In cents. */
  amount: number | null;
  count: number;
}

export interface ChargeExpenseOut {
  id: string;
  /** How its list names it: its supplier, else the document's file. */
  title: string;
  status: 'reading' | 'to_review' | 'confirmed';
  supplier_name: string;
  number: string;
  issue_date: string | null;
  /** The expense's total, in cents: unlike the charge's amount when it was linked by hand. */
  total: number;
  file_name: string;
}

export interface ChargeLinkIn {
  id: string;
  /** The expense already in Expenses that goes with the charge. */
  expense_id: string;
}

export interface ChargeListIn {
  limit?: number;
  offset?: number;
  /** A piece of the charge's description. */
  search?: string | null;
  status?: 'missing' | 'matched' | 'not_needed' | null;
  statement_id?: string | null;
  /** Charged on or after this day. */
  date_from?: string | null;
  /** Charged on or before this day. */
  date_to?: string | null;
  /** Column to sort by. */
  sort?: 'date' | 'description' | 'amount';
  /** Sort direction. */
  dir?: 'asc' | 'desc';
}

export interface ChargeOut {
  id: string;
  date: string;
  description: string;
  /** Who was paid and the bank's remarks, when the statement brings them. */
  details: string;
  /** What went out of the account, in cents. */
  amount: number;
  status: 'missing' | 'matched' | 'not_needed';
  expense: ChargeExpenseOut | null;
  /** The charge less its expense's total, in cents, when they differ (a pair linked by hand); none when they agree. */
  difference: number | null;
  statement_id: string;
  statement_name: string;
}

export interface ChargePage {
  rows: ChargeOut[];
  total: number;
  limit: number;
  offset: number;
}

export interface ChargeRefIn {
  id: string;
}

export interface ChargeSummaryIn {
  /** Charged on or after this day. */
  date_from?: string | null;
  /** Charged on or before this day. */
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
  id: string;
}

export interface ChargeUploadOut {
  charge: ChargeOut;
  /** True when the document was uploaded already and its expense is tied as it is. */
  existing: boolean;
}

export interface ConfirmIn {
  id: string;
  /** True when the person said it is not a duplicate of a similar one. */
  other_invoice?: boolean;
}

export interface DiscardedOut {
  id: string;
}

export interface DocumentOut {
  name: string;
  content_type: string;
  /** Bytes. */
  size: number;
}

export interface DueCountOut {
  count: number;
  /** Of them, how many are past their due date. */
  overdue: number;
  /** The oldest due date among them. */
  earliest: string | null;
}

export interface DueOut {
  id: string;
  supplier_name: string;
  number: string;
  due_date: string;
  /** In cents. */
  total: number | null;
  overdue: boolean;
}

export interface DuplicateOut {
  id: string;
  status: 'reading' | 'to_review' | 'confirmed';
  supplier_name: string;
  number: string;
  issue_date: string | null;
  /** In cents. */
  total: number;
}

export interface ExpenseFileIn {
  id: string;
  /** Shown in the page rather than downloaded, when its type can be shown. */
  inline?: boolean;
  /** Whether the answer carries the document itself; false, only for the page that streams it. */
  content?: boolean;
}

export interface ExpenseFileOut {
  name: string;
  content_type: string;
  /** Bytes. */
  size: number;
  preview: 'image' | 'pdf' | 'text' | 'table' | 'json' | 'audio' | 'video' | '';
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
  kind?: 'invoice' | 'receipt' | null;
  category?: 'goods' | 'supplies' | 'rent' | 'services' | 'repairs' | 'insurance' | 'marketing' | 'transport' | 'bank_fees' | 'other' | null;
  paid?: boolean | null;
  supplier_id?: string | null;
  /** Issued on or after this day. */
  date_from?: string | null;
  /** Issued on or before this day. */
  date_to?: string | null;
  /** True: only the documents read with no invoice datum found; false: the others. */
  no_data?: boolean | null;
}

export interface ExpenseListIn {
  limit?: number;
  offset?: number;
  /** A piece of the supplier's name, tax ID or number. */
  search?: string | null;
  kind?: 'invoice' | 'receipt' | null;
  category?: 'goods' | 'supplies' | 'rent' | 'services' | 'repairs' | 'insurance' | 'marketing' | 'transport' | 'bank_fees' | 'other' | null;
  paid?: boolean | null;
  supplier_id?: string | null;
  /** Issued on or after this day. */
  date_from?: string | null;
  /** Issued on or before this day. */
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
  id: string;
  /** How its list names it: its supplier, else the document's file. */
  title: string;
  status: 'reading' | 'to_review' | 'confirmed';
  kind: 'invoice' | 'receipt';
  supplier_name: string;
  supplier_tax_id: string;
  number: string;
  issue_date: string | null;
  /** In cents: the bases of its VAT lines, added up. */
  base: number;
  /** In cents: the VAT of its VAT lines, added up. */
  vat: number;
  /** In cents. */
  total: number;
  category: 'goods' | 'supplies' | 'rent' | 'services' | 'repairs' | 'insurance' | 'marketing' | 'transport' | 'bank_fees' | 'other' | '';
  paid: boolean;
  due_date: string | null;
  registry_year: number | null;
  registry_number: number | null;
  /** Its register entry as year-number (2027-1); empty until it is confirmed. */
  registry: string;
  reading_failure: 'quota' | 'unsupported' | 'too_large' | 'unreadable' | 'unavailable' | '';
  possible_duplicate: boolean;
  /** Read without a failure and no invoice datum found in the document. */
  no_data: boolean;
  file_name: string;
  created_at: string;
  updated_at: string;
  supplier: SupplierRefOut | null;
  vat_breakdown: TaxLineOut[];
  withholding_rate: string | null;
  /** In cents. */
  withholding_amount: number;
  duplicates: DuplicateOut[];
  document: DocumentOut;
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
  supplier_name?: string | null;
  /** The supplier's tax ID, as printed. */
  supplier_tax_id?: string | null;
  /** The supplier's invoice number, with its series. */
  number?: string | null;
  issue_date?: string | null;
  /** One row per VAT rate. */
  vat_breakdown?: TaxLineIn[] | null;
  withholding_rate?: number | string | null;
  /** The income tax withheld, in cents. */
  withholding_amount?: number | null;
  /** What is to be paid, in cents; with tax lines, it is worked out from them. */
  total?: number | null;
  category?: 'goods' | 'supplies' | 'rent' | 'services' | 'repairs' | 'insurance' | 'marketing' | 'transport' | 'bank_fees' | 'other' | null;
  paid?: boolean | null;
  due_date?: string | null;
  id: string;
}

export interface ExpenseRefIn {
  id: string;
}

export interface ExpenseRowOut {
  id: string;
  /** How its list names it: its supplier, else the document's file. */
  title: string;
  status: 'reading' | 'to_review' | 'confirmed';
  kind: 'invoice' | 'receipt';
  supplier_name: string;
  supplier_tax_id: string;
  number: string;
  issue_date: string | null;
  /** In cents: the bases of its VAT lines, added up. */
  base: number;
  /** In cents: the VAT of its VAT lines, added up. */
  vat: number;
  /** In cents. */
  total: number;
  category: 'goods' | 'supplies' | 'rent' | 'services' | 'repairs' | 'insurance' | 'marketing' | 'transport' | 'bank_fees' | 'other' | '';
  paid: boolean;
  due_date: string | null;
  registry_year: number | null;
  registry_number: number | null;
  /** Its register entry as year-number (2027-1); empty until it is confirmed. */
  registry: string;
  reading_failure: 'quota' | 'unsupported' | 'too_large' | 'unreadable' | 'unavailable' | '';
  possible_duplicate: boolean;
  /** Read without a failure and no invoice datum found in the document. */
  no_data: boolean;
  file_name: string;
  created_at: string;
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
  existing: boolean;
}

export interface FolderFileOut {
  path: string;
  name: string;
  /** Bytes. */
  size: number;
  modified: string | null;
  content_type: string;
  preview: 'image' | 'pdf' | 'text' | 'table' | 'json' | 'audio' | 'video' | '';
  opens: string;
  read: ReadOut;
}

export interface FolderIn {
  /** A folder of the expenses' documents, «2026/invoices». */
  folder?: string;
}

export interface FolderNodeOut {
  path: string;
  name: string;
  children: FolderNodeOut[];
}

export interface FolderOut {
  folders: FolderNodeOut[];
  files: FolderFileOut[];
}

export interface LastSendOut {
  period_from: string;
  period_to: string;
  emails: PeriodEmailOut[];
}

export interface MonthAmountOut {
  /** The first day of the month. */
  month: string;
  /** In cents. */
  amount: number | null;
}

export interface NextSendOut {
  on: string;
  period_from: string;
  period_to: string;
}

export interface Page_ExpenseRowOut_ {
  rows: ExpenseRowOut[];
  total: number;
  limit: number;
  offset: number;
}

export interface Page_SupplierListRow_ {
  rows: SupplierListRow[];
  total: number;
  limit: number;
  offset: number;
}

export interface PaidInBankOut {
  date: string;
  description: string;
}

export interface PayableOut {
  /** What the confirmed unpaid expenses add up to, of any date, in cents. */
  payable: number | null;
  payable_count: number;
  /** The next due dates of the unpaid expenses, overdue first. */
  upcoming: DueOut[];
}

export interface PeriodEmailOut {
  to_address: string;
  status: 'queued' | 'sending' | 'sent' | 'failed';
  failure: 'refused' | 'unavailable' | 'no_reply' | 'not_built' | 'unconfirmed' | 'not_a_member' | 'password_rejected' | 'signed_out' | '';
}

/** The read that gives a document's bytes, and what it takes. */
export interface ReadOut {
  operation: string;
  params: Record<string, string>;
}

export interface SettingsOut {
  send_enabled: boolean;
  send_to: string[];
  /** The business's own address the listing leaves from; empty: ERPlora's. */
  send_from: string;
  send_every: 'month' | 'quarter';
  remind_enabled: boolean;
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
  added: number;
  already: number;
}

export interface StatementListIn {
  limit?: number;
  offset?: number;
  /** Column to sort by; created_at is when it was uploaded. */
  sort?: 'created_at' | 'file_name' | 'period_from' | 'charges_read';
  /** Sort direction. */
  dir?: 'asc' | 'desc';
}

export interface StatementOut {
  id: string;
  file_name: string;
  /** A PDF or a photo is `reading` until the assistant has read it. */
  status: 'reading' | 'read' | 'not_read';
  /** Why it was not read, when it was not. */
  reading_failure: 'quota' | 'unsupported' | 'too_large' | 'unreadable' | 'unavailable' | 'cut' | 'empty' | '';
  charges_read: number;
  period_from: string | null;
  period_to: string | null;
  created_at: string;
}

export interface StatementPage {
  rows: StatementOut[];
  total: number;
  limit: number;
  offset: number;
}

export interface StatementRefIn {
  id: string;
}

export interface StatementRowIn {
  date: string;
  description?: string;
  /** Who was paid and the bank's remarks. */
  details?: string;
  /** What went out of the account, in cents. */
  amount: number;
}

export interface StatementUploadOut {
  statement: StatementOut;
  /** True when the same file was uploaded already and its statement is given as it is. */
  existing: boolean;
}

export interface SupplierAmountOut {
  id: string;
  name: string;
  /** In cents. */
  amount: number | null;
  count: number;
}

/** One supplier, with the business's own fields. */
export interface SupplierDetailOut {
  id: string;
  name: string;
  tax_id: string;
  expense_count: number;
  created_at: string;
  updated_at: string;
  /** The active custom fields with its values. */
  custom_fields: BaseCustomFieldValueOut[];
}

export interface SupplierListIn {
  /** Only records with these values in the custom fields that are a choice or a yes or no, each as <field id>:<value> (an option, true or false); the ids are in base.record_field.list. */
  field_filters?: string[];
  limit?: number;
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
  id: string;
  name: string;
  tax_id: string;
  expense_count: number;
  created_at: string;
  updated_at: string;
  /** Its value in each active custom field that has one, by the field's id. */
  field_values: Record<string, string>;
}

export interface SupplierPatchIn {
  id: string;
  name?: string | null;
  tax_id?: string | null;
  /** The custom fields' values; the ones not sent stay as they are. When sent, every required field must end up with a value. */
  field_values?: BaseCustomFieldValueIn[] | null;
}

export interface SupplierRefIn {
  id: string;
}

export interface SupplierRefOut {
  id: string;
  name: string;
  tax_id: string;
}

export interface TaxLineIn {
  /** The taxable base, in cents. */
  base: number | null;
  /** The VAT rate, in percent. */
  rate: number | string;
  /** The VAT of the base, in cents, as the document says it. */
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
    'expense.balance.breakdown': { input: BalanceIn; output: BreakdownOut };
    /** What the business owes its suppliers today, whatever the date of each bill: the total in cents, how many bills they are, and the next due dates, overdue first. */
    'expense.balance.payable': { input: Record<string, never>; output: PayableOut };
    'expense.balance.summary': { input: BalanceIn; output: BalanceOut };
    /** The expenses a bank debit can be tied to, by its id: those read that go with no debit and were not rejected for this one, the nearest amount first and, for the same amount, the nearest issue date. Searched by supplier or number. */
    'expense.charge.candidates': { input: CandidatesIn; output: CandidatesOut };
    'expense.charge.link': { input: ChargeLinkIn; output: ChargeOut };
    /** What went out of the bank account, debit by debit, as the uploaded statements say it: what for, to whom, the day, the amount in cents, whether its invoice is `missing`, it is `matched` with an expense or it is `not_needed`, and that expense. Filtered by that status, a statement or dates, and searched by the bank's words. */
    'expense.charge.list': { input: ChargeListIn; output: ChargePage };
    'expense.charge.mark_needed': { input: ChargeRefIn; output: ChargeOut };
    'expense.charge.mark_not_needed': { input: ChargeRefIn; output: ChargeOut };
    /** How many bank debits lack their invoice and what those add up to in cents, between two dates or of any; and how far the debits are from the totals of the expenses tied to them. */
    'expense.charge.summary': { input: ChargeSummaryIn; output: ChargeSummaryOut };
    'expense.charge.unmatch': { input: ChargeRefIn; output: ChargeOut };
    'expense.charge.upload_invoice': { input: ChargeUploadIn; output: ChargeUploadOut };
    /** Confirms a received invoice or receipt that was reviewed, by its id: it gets its place in the year's register, the card of who issued it is filed and from then on it counts. One that looks like an expense already there is refused unless other_invoice is true: it is a different one. */
    'expense.expense.confirm': { input: ConfirmIn; output: ExpenseOut };
    'expense.expense.discard': { input: ExpenseRefIn; output: DiscardedOut };
    /** Hands the person the document of an expense, by its id: the PDF or the photo kept with it. */
    'expense.expense.file': { input: ExpenseFileIn; output: ExpenseFileOut };
    'expense.expense.get': { input: ExpenseRefIn; output: ExpenseOut };
    'expense.expense.list': { input: ExpenseListIn; output: Page_ExpenseRowOut_ };
    'expense.expense.mark_paid': { input: ExpenseRefIn; output: ExpenseOut };
    /** How far the reading of some expenses has got, by their ids: `reading`, `to_review` or `confirmed`, and none for one that no longer exists. */
    'expense.expense.statuses': { input: ExpenseStatusesIn; output: ExpenseStatusesOut };
    /** What the expenses of a search add up to, in cents: the confirmed ones, those of them still to pay and those overdue, and how many each is; searched and filtered as the list of expenses. */
    'expense.expense.totals': { input: ExpenseFiltersIn; output: ExpenseTotalsOut };
    /** The expense by its id; only the data sent change, and a date or a rate sent empty is cleared. */
    'expense.expense.update': { input: ExpensePatchIn; output: ExpenseOut };
    /** Adds to the expenses an invoice or a receipt the business received, from its PDF or its photo: it is read apart and waits to be reviewed. The same file again gives the expense it already is. */
    'expense.expense.upload': { input: ExpenseUploadIn; output: ExpenseUploadOut };
    /** The documents of the confirmed expenses as Files keeps them: a folder per year of issue, in it one for the invoices and one for the receipts, and the documents of the one asked for, named by date, supplier and number. */
    'expense.folder.list': { input: FolderIn; output: FolderOut };
    /** Sends again a document whose reading waiting may have mended (an assistant that did not answer, the month's messages used up). */
    'expense.reading.retry': { input: ExpenseRefIn; output: ExpenseOut };
    /** The settings of Expenses: whether each period's listing is emailed to the accountant, to whom, how often and when the next one goes; and the reminder of what falls due, with how many days before. */
    'expense.settings.get': { input: Record<string, never>; output: SettingsOut };
    'expense.settings.update': { input: SettingsPatchIn; output: SettingsOut };
    'expense.statement.delete': { input: StatementRefIn; output: StatementDeletedOut };
    'expense.statement.import': { input: StatementImportIn; output: StatementImportOut };
    /** The bank statements uploaded, each with its file, how many charges were read from it and of which days, and whether it is still being read or why it could not be. */
    'expense.statement.list': { input: StatementListIn; output: StatementPage };
    /** Uploads a bank statement from its PDF or its photo: its debits are read apart and matched with the expenses. An Excel or a CSV is imported on the bank's screen instead. */
    'expense.statement.upload': { input: ExpenseUploadIn; output: StatementUploadOut };
    'expense.supplier.get': { input: SupplierRefIn; output: SupplierDetailOut };
    'expense.supplier.list': { input: SupplierListIn; output: Page_SupplierListRow_ };
    'expense.supplier.update': { input: SupplierPatchIn; output: SupplierDetailOut };
  }
}
