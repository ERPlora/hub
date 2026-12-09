import { type Money, moneyFieldText, parseMoney } from '@erplora/ui/components';

import type { ExpenseCategory, ExpenseDetail, ExpenseKind, ExpensePatchInput } from '../operations/expense';

export interface TaxLineDraft {
  base: string;
  rate: string;
  tax: string;
}

export interface ExpenseDraft {
  id: string;
  kind: ExpenseKind;
  supplier_name: string;
  supplier_tax_id: string;
  number: string;
  issue_date: string;
  vat_breakdown: TaxLineDraft[];
  withholding_rate: string;
  withholding_amount: string;
  total: string;
  category: ExpenseCategory | '';
  paid: boolean;
  due_date: string;
}

export function draftOf(expense: ExpenseDetail, locale: string, money?: Money): ExpenseDraft {
  const amount = (cents: number) => moneyFieldText(cents, locale, money);
  return {
    id: expense.id,
    kind: expense.kind,
    supplier_name: expense.supplier_name,
    supplier_tax_id: expense.supplier_tax_id,
    number: expense.number,
    issue_date: expense.issue_date ?? '',
    vat_breakdown: expense.vat_breakdown.map((line) => ({ base: amount(line.base), rate: line.rate, tax: amount(line.tax) })),
    withholding_rate: expense.withholding_rate ?? '',
    withholding_amount: amount(expense.withholding_amount),
    total: amount(expense.total),
    category: expense.category,
    paid: expense.paid,
    due_date: expense.due_date ?? '',
  };
}

function cents(text: string, money?: Money): number | null {
  const read = parseMoney(text, { money });
  return read.ok ? read.cents : null;
}

export function inputOf(draft: ExpenseDraft, money?: Money): ExpensePatchInput {
  return {
    id: draft.id,
    kind: draft.kind,
    supplier_name: draft.supplier_name,
    supplier_tax_id: draft.supplier_tax_id,
    number: draft.number,
    issue_date: draft.issue_date || null,
    vat_breakdown: draft.vat_breakdown.map((line) => ({ base: cents(line.base, money), rate: line.rate, tax: cents(line.tax, money) })),
    withholding_rate: draft.withholding_rate || null,
    withholding_amount: cents(draft.withholding_amount, money),
    total: cents(draft.total, money),
    category: draft.category || null,
    paid: draft.paid,
    due_date: draft.paid ? null : draft.due_date || null,
  };
}

export function expectedTotal(draft: ExpenseDraft, money?: Money): number {
  const lines = draft.vat_breakdown.reduce((sum, line) => sum + (cents(line.base, money) ?? 0) + (cents(line.tax, money) ?? 0), 0);
  return lines - (cents(draft.withholding_amount, money) ?? 0);
}

export function totalMismatch(draft: ExpenseDraft, money?: Money): boolean {
  if (!draft.vat_breakdown.length) return false;
  const total = cents(draft.total, money);
  return total !== null && total !== expectedTotal(draft, money);
}

const FORM_FIELDS: ReadonlySet<string> = new Set<Exclude<keyof ExpenseDraft, 'id'>>([
  'kind', 'supplier_name', 'supplier_tax_id', 'number', 'issue_date', 'vat_breakdown', 'withholding_rate',
  'withholding_amount', 'total', 'category', 'paid', 'due_date',
]);
const LINE_FIELD = /^vat_breakdown\.\d+\.(base|rate|tax)$/;

/** The reasons of a refusal that no field of the review form shows, once each: the page says them on their own. */
export function unplacedReasons(fields: Record<string, string>): string[] {
  const unplaced = Object.entries(fields).filter(([field]) => !FORM_FIELDS.has(field) && !LINE_FIELD.test(field));
  return [...new Set(unplaced.map(([, reason]) => reason))];
}
