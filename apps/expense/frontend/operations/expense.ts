import type { CustomFieldValueIn, CustomFieldValueOut } from '../../../../base/frontend/operations/custom_fields';
export type ExpenseStatus = 'reading' | 'to_review' | 'confirmed';
export type ExpenseKind = 'invoice' | 'receipt';
export type ExpenseCategory = 'goods' | 'supplies' | 'rent' | 'services' | 'repairs' | 'insurance' | 'marketing' | 'transport' | 'bank_fees' | 'other';
export type ReadingFailure = 'quota' | 'unsupported' | 'too_large' | 'unreadable' | 'unavailable' | '';
export type BalancePeriod = 'this_month' | 'last_month' | 'this_quarter' | 'this_year'
  | `${number}-${number}` | `${number}-Q${number}` | `${number}-H${number}` | `${number}`
  | `${number}-${number}-${number}/${number}-${number}-${number}`;
export type PreviewKind = 'image' | 'pdf' | 'text' | 'table' | 'json' | 'audio' | 'video' | '';

export interface TaxLine {
  base: number;
  rate: string;
  tax: number;
}

export interface ExpenseRow {
  id: string;
  /** How its list names it: its supplier, else the document’s file. */
  title: string;
  status: ExpenseStatus;
  kind: ExpenseKind;
  supplier_name: string;
  supplier_tax_id: string;
  number: string;
  issue_date: string | null;
  base: number;
  vat: number;
  total: number;
  category: ExpenseCategory | '';
  paid: boolean;
  due_date: string | null;
  registry_year: number | null;
  registry_number: number | null;
  /** Its register entry as year-number (`2027-1`); empty until it is confirmed. */
  registry: string;
  reading_failure: ReadingFailure;
  possible_duplicate: boolean;
  /** Read without a failure and no invoice datum found in the document: the server decides. */
  no_data: boolean;
  file_name: string;
  created_at: string;
  updated_at: string;
}

export interface ExpenseDetail extends ExpenseRow {
  supplier: { id: string; name: string; tax_id: string } | null;
  vat_breakdown: TaxLine[];
  withholding_rate: string | null;
  withholding_amount: number;
  duplicates: { id: string; status: ExpenseStatus; supplier_name: string; number: string; issue_date: string | null; total: number }[];
  document: { name: string; content_type: string; size: number };
  confirmed_at: string | null;
  /** The charge of the bank statement it goes with, whose date says when it was paid. */
  bank_charge?: { date: string; description: string } | null;
  /** The document's currency when it is not the business's: its amounts are written in the business's. */
  document_currency: string;
}

export interface ExpensePage {
  rows: ExpenseRow[];
  total: number;
  limit: number;
  offset: number;
}

/** What the list's status filter takes: a status an expense keeps, or the confirmed ones still to pay (`unpaid`) and
 *  those of them past their due date (`overdue`). */
export type ExpenseListStatus = ExpenseStatus | 'unpaid' | 'overdue';

/** The list's search and filters without its status: what its figures add up. */
export interface ExpenseFiltersInput {
  search?: string;
  kind?: ExpenseKind;
  category?: ExpenseCategory;
  paid?: boolean;
  supplier_id?: string;
  date_from?: string;
  date_to?: string;
  no_data?: boolean;
}

export interface ExpenseListInput extends ExpenseFiltersInput {
  limit?: number;
  offset?: number;
  status?: ExpenseListStatus;
  sort?: ExpenseSort;
  dir?: 'asc' | 'desc';
}

/** What the list's expenses add up to; an amount is null to whoever does not see the business's totals. */
export interface ExpenseTotals {
  spent_amount: number | null;
  spent_count: number;
  unpaid_amount: number | null;
  unpaid_count: number;
  overdue_amount: number | null;
  overdue_count: number;
}

/** The columns `expense.expense.list` sorts by; `created_at` is when the document arrived. */
export type ExpenseSort = 'created_at' | 'supplier_name' | 'number' | 'issue_date' | 'total' | 'status' | 'paid';
/** The columns `expense.supplier.list` sorts by. */
export type SupplierSort = 'name' | 'tax_id' | 'expense_count';

export interface ExpensePatchInput {
  id: string;
  kind?: ExpenseKind;
  supplier_name?: string;
  supplier_tax_id?: string;
  number?: string;
  issue_date?: string | null;
  vat_breakdown?: { base: number | null; rate: string; tax: number | null }[];
  withholding_rate?: string | null;
  withholding_amount?: number | null;
  total?: number | null;
  category?: ExpenseCategory | null;
  paid?: boolean;
  due_date?: string | null;
}

export interface Supplier {
  id: string;
  name: string;
  tax_id: string;
  expense_count: number;
  created_at: string;
  updated_at: string;
  /** Only in the list: its value in each of the business's own fields that has one, by the field's id. */
  field_values?: Record<string, string>;
  /** Only in one supplier read or saved: the business's own fields with its values. */
  custom_fields?: CustomFieldValueOut[];
}

export interface Balance {
  period: BalancePeriod;
  date_from: string;
  date_to: string;
  income: number | null;
  expenses: number | null;
  result: number | null;
  result_is: 'vat_due_taken_off' | 'vat_to_offset_counted' | null;
  vat_output: number | null;
  vat_input: number | null;
  vat_due: number | null;
  vat_to_offset: number | null;
  payable: number | null;
  payable_count: number;
  expense_count: number;
}

export interface BalanceBreakdown {
  period: BalancePeriod;
  date_from: string;
  date_to: string;
  categories: { category: ExpenseCategory | ''; amount: number | null; count: number }[];
  upcoming: { id: string; supplier_name: string; number: string; due_date: string; total: number | null; overdue: boolean }[];
  months: { month: string; amount: number | null }[];
  suppliers: { id: string; name: string; amount: number | null; count: number }[];
}

/** Where some expenses are in their reading: `null` once one no longer exists. */
export interface ExpenseStatuses {
  rows: { id: string; status: ExpenseStatus | null }[];
}

/** What is owed to suppliers today, of any date: it does not depend on the balance's period. */
export interface Payable {
  payable: number | null;
  payable_count: number;
  upcoming: BalanceBreakdown['upcoming'];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'expense.expense.list': { input: ExpenseListInput; output: ExpensePage };
    'expense.expense.totals': { input: ExpenseFiltersInput; output: ExpenseTotals };
    'expense.expense.get': { input: { id: string }; output: ExpenseDetail };
    'expense.expense.statuses': { input: { ids: string[] }; output: ExpenseStatuses };
    'expense.expense.file': {
      input: { id: string; inline?: boolean; content?: boolean };
      output: {
        name: string;
        content_type: string;
        size: number;
        preview: PreviewKind;
        key: string;
        filename: string;
        content_base64: string;
      };
    };
    'expense.expense.upload': {
      input: { name: string; content_base64: string };
      output: { expense: ExpenseDetail; existing: boolean };
    };
    'expense.expense.update': { input: ExpensePatchInput; output: ExpenseDetail };
    'expense.expense.confirm': { input: { id: string; other_invoice?: boolean }; output: ExpenseDetail };
    'expense.expense.discard': { input: { id: string }; output: { id: string } };
    'expense.expense.mark_paid': { input: { id: string }; output: ExpenseDetail };
    'expense.reading.retry': { input: { id: string }; output: ExpenseDetail };
    'expense.supplier.list': {
      input: { limit?: number; offset?: number; search?: string; field_filters?: string[]; sort?: SupplierSort; dir?: 'asc' | 'desc' };
      output: { rows: Supplier[]; total: number; limit: number; offset: number };
    };
    'expense.supplier.get': { input: { id: string }; output: Supplier };
    'expense.supplier.update': { input: { id: string; name?: string; tax_id?: string; field_values?: CustomFieldValueIn[] }; output: Supplier };
    'expense.balance.summary': { input: { period?: BalancePeriod }; output: Balance };
    'expense.balance.breakdown': { input: { period?: BalancePeriod }; output: BalanceBreakdown };
    'expense.balance.payable': { input: Record<string, never>; output: Payable };
  }
}
