import type { ExpenseStatus } from './expense';

export type ChargeStatus = 'missing' | 'matched' | 'not_needed';
export type ChargeSort = 'date' | 'description' | 'amount';
export type StatementSort = 'created_at' | 'file_name' | 'period_from' | 'charges_read';

export interface BankCharge {
  id: string;
  date: string;
  description: string;
  /** Who was paid and the bank's remarks, when the statement brings them. */
  details: string;
  /** What went out of the account, in positive cents. */
  amount: number;
  status: ChargeStatus;
  expense: {
    id: string;
    /** How Expenses names it: its supplier, else the document's file. */
    title: string;
    status: ExpenseStatus; supplier_name: string; number: string; issue_date: string | null;
    /** In cents: unlike the charge's amount when it was linked by hand. */
    total: number;
    file_name: string;
  } | null;
  /** The charge less its expense's total, in cents, when they differ (a pair linked by hand); null when they agree. */
  difference: number | null;
  statement_id: string;
  statement_name: string;
}

/** An expense a charge can be linked with by hand. */
export interface LinkCandidate {
  id: string;
  status: ExpenseStatus;
  supplier_name: string;
  number: string;
  issue_date: string | null;
  total: number;
  file_name: string;
}

/** What the Dashboard says of the bank, for some dates; amounts in cents. */
export interface ChargeSummary {
  statements: number;
  missing: number;
  /** Null for whoever does not see the business totals, like the rest of the Dashboard's amounts. */
  missing_amount: number | null;
  /** The charges less the totals of the expenses they go with: only a pair linked by hand leaves them apart. */
  difference: number | null;
}

export type StatementStatus = 'reading' | 'read' | 'not_read';
/** Why a statement was not read. */
export const STATEMENT_FAILURES = ['quota', 'unsupported', 'too_large', 'unreadable', 'unavailable', 'cut', 'empty'] as const;
export type StatementFailure = (typeof STATEMENT_FAILURES)[number] | '';

export interface BankStatement {
  id: string;
  file_name: string;
  status: StatementStatus;
  reading_failure: StatementFailure;
  charges_read: number;
  period_from: string | null;
  period_to: string | null;
  created_at: string;
}

export interface ChargeListInput {
  limit?: number;
  offset?: number;
  search?: string;
  status?: ChargeStatus;
  statement_id?: string;
  date_from?: string;
  date_to?: string;
  sort?: ChargeSort;
  dir?: 'asc' | 'desc';
}

interface Page<T> {
  rows: T[];
  total: number;
  limit: number;
  offset: number;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'expense.charge.list': { input: ChargeListInput; output: Page<BankCharge> };
    'expense.statement.list': {
      input: { limit?: number; offset?: number; sort?: StatementSort; dir?: 'asc' | 'desc' };
      output: Page<BankStatement>;
    };
    'expense.statement.import': {
      input: { name: string; rows: { date: string; description: string; details: string; amount: number }[] };
      output: { statement: BankStatement | null; added: number; already: number };
    };
    'expense.statement.delete': { input: { id: string }; output: { id: string } };
    'expense.statement.upload': {
      input: { name: string; content_base64: string };
      output: { statement: BankStatement; existing: boolean };
    };
    'expense.charge.upload_invoice': {
      input: { id: string; name: string; content_base64: string };
      output: { charge: BankCharge; existing: boolean };
    };
    'expense.charge.mark_not_needed': { input: { id: string }; output: BankCharge };
    'expense.charge.mark_needed': { input: { id: string }; output: BankCharge };
    'expense.charge.unmatch': { input: { id: string }; output: BankCharge };
    'expense.charge.candidates': { input: { id: string; search?: string }; output: { rows: LinkCandidate[] } };
    'expense.charge.link': { input: { id: string; expense_id: string }; output: BankCharge };
    'expense.charge.summary': { input: { date_from?: string; date_to?: string }; output: ChargeSummary };
  }
}
