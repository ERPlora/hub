import { decimalFieldText, type Money, moneyFieldText, parseMoney, serverDecimal } from '@erplora/ui/components';

import { rateOf, taxAt } from '../../../invoice/frontend/lib/sheetFigures';
import type { ExpenseListIn, ExpenseOut, ExpensePatchIn } from '../../../../frontend/generated/operation-types/expense';

export interface TaxLineDraft {
  base: string;
  rate: string;
  tax: string;
}

export interface ExpenseDraft {
  id: string;
  kind: ExpenseOut['kind'];
  supplier_name: string;
  supplier_tax_id: string;
  number: string;
  issue_date: string;
  vat_breakdown: TaxLineDraft[];
  withholding_rate: string;
  withholding_amount: string;
  total: string;
  /** The total was typed by hand: it no longer follows the VAT lines, also after they are all taken away. */
  total_typed: boolean;
  category: NonNullable<ExpenseListIn['category']> | '';
  paid: boolean;
  due_date: string;
}

export function draftOf(expense: ExpenseOut, locale: string, money?: Money): ExpenseDraft {
  const amount = (cents: number) => moneyFieldText(cents, locale, money);
  const draft: ExpenseDraft = {
    id: expense.id,
    kind: expense.kind,
    supplier_name: expense.supplier_name,
    supplier_tax_id: expense.supplier_tax_id,
    number: expense.number,
    issue_date: expense.issue_date ?? '',
    vat_breakdown: expense.vat_breakdown.map((line) => ({ base: amount(line.base), rate: decimalFieldText(line.rate, locale), tax: amount(line.tax) })),
    withholding_rate: decimalFieldText(expense.withholding_rate, locale),
    withholding_amount: amount(expense.withholding_amount),
    total: amount(expense.total),
    total_typed: false,
    category: expense.category,
    paid: expense.paid,
    due_date: expense.due_date ?? '',
  };
  return { ...draft, total_typed: !totalFollows(draft, money) };
}

/** What the Hub `saved` of the draft it was sent, with what was changed on screen since: `now` is the draft on screen. */
export function withChangesSince(sent: ExpenseDraft, now: ExpenseDraft, saved: ExpenseDraft): ExpenseDraft {
  const changed = Object.entries(now).filter(([field, value]) => JSON.stringify(value) !== JSON.stringify(sent[field as keyof ExpenseDraft]));
  return { ...saved, ...Object.fromEntries(changed) };
}

function cents(text: string, money?: Money): number | null {
  const read = parseMoney(text, { money });
  return read.ok ? read.cents : null;
}

function workedOutTax(line: TaxLineDraft, money?: Money): number | undefined {
  const base = cents(line.base, money);
  const rate = rateOf(line.rate);
  return base === null || rate === undefined ? undefined : taxAt(base, rate);
}

/** The VAT of `line` in cents: as typed or, left empty, worked out from its base and rate. */
function lineTax(line: TaxLineDraft, money?: Money): number | null {
  return line.tax.trim() ? cents(line.tax, money) : workedOutTax(line, money) ?? null;
}

/** Whether an amount still follows the figure worked out for it: left empty, or showing that same figure. */
function follows(text: string, workedOut: number | undefined, money?: Money): boolean {
  return !text.trim() || cents(text, money) === workedOut;
}

/** `line` with `change`; its VAT follows its base and rate until it is typed by hand. */
export function withVat(line: TaxLineDraft, change: Partial<TaxLineDraft>, { locale, money }: { locale: string; money?: Money }): TaxLineDraft {
  const changed = { ...line, ...change };
  if (change.tax !== undefined || !follows(line.tax, workedOutTax(line, money), money)) return changed;
  const tax = workedOutTax(changed, money);
  return { ...changed, tax: tax === undefined ? '' : moneyFieldText(tax, locale, money) };
}

export function inputOf(draft: ExpenseDraft, money?: Money): ExpensePatchIn {
  return {
    id: draft.id,
    kind: draft.kind,
    supplier_name: draft.supplier_name,
    supplier_tax_id: draft.supplier_tax_id,
    number: draft.number,
    issue_date: draft.issue_date || null,
    vat_breakdown: draft.vat_breakdown.map((line) => ({ base: cents(line.base, money), rate: serverDecimal(line.rate) ?? '', tax: lineTax(line, money) })),
    withholding_rate: serverDecimal(draft.withholding_rate),
    withholding_amount: cents(draft.withholding_amount, money),
    total: cents(draft.total, money),
    category: draft.category || null,
    paid: draft.paid,
    due_date: draft.due_date || null,
  };
}

export function expectedTotal(draft: ExpenseDraft, money?: Money): number {
  const lines = draft.vat_breakdown.reduce((sum, line) => sum + (cents(line.base, money) ?? 0) + (lineTax(line, money) ?? 0), 0);
  return lines - (cents(draft.withholding_amount, money) ?? 0);
}

/** Whether a total shown follows the VAT lines rather than having been typed: their sum, or without lines 0, or empty. */
function totalFollows(draft: ExpenseDraft, money?: Money): boolean {
  return follows(draft.total, draft.vat_breakdown.length ? expectedTotal(draft, money) : 0, money);
}

/** `draft` with `change`; with VAT lines, its total follows them until it is typed by hand, and taking every line away
 *  leaves the last total, still following. A sum below zero (a withholding the lines do not cover yet) is no amount for the
 *  field: it stays empty, still following. */
export function withTotal(draft: ExpenseDraft, change: Partial<ExpenseDraft>, { locale, money }: { locale: string; money?: Money }): ExpenseDraft {
  const changed = { ...draft, ...change };
  if (change.total !== undefined) return { ...changed, total_typed: !totalFollows(changed, money) };
  if (draft.total_typed || !changed.vat_breakdown.length) return changed;
  const total = expectedTotal(changed, money);
  return { ...changed, total: total < 0 ? '' : moneyFieldText(total, locale, money) };
}

/** The amounts the form worked out by itself after a change of `typed`, by the name of their field: the total, and the
 *  VAT of a line whose base or rate changed. Never the one typed, whose own event says it changed. */
export function workedOutAfter(typed: keyof ExpenseDraft, before: ExpenseDraft, after: ExpenseDraft): string[] {
  const filled = (was: string, is: string) => is !== '' && is !== was;
  const sameLines = before.vat_breakdown.length === after.vat_breakdown.length;
  const lines = after.vat_breakdown.flatMap((line, index) => {
    const was = before.vat_breakdown[index];
    const follows = sameLines && (line.base !== was.base || line.rate !== was.rate);
    return follows && filled(was.tax, line.tax) ? [`vat_breakdown.${index}.tax`] : [];
  });
  return typed !== 'total' && filled(before.total, after.total) ? [...lines, 'total'] : lines;
}

/** Whether an amount of `draft` is typed in a way its field refuses, below zero or no amount: the field says why, and the
 *  server would only hear it left empty. Without the money nothing is judged, as in the field. */
export function refusesAmount(draft: ExpenseDraft, money?: Money): boolean {
  const typed = [...draft.vat_breakdown.flatMap((line) => [line.base, line.tax]), draft.withholding_amount, draft.total];
  return !!money && typed.some((text) => !parseMoney(text, { money }).ok);
}

export function totalMismatch(draft: ExpenseDraft, money?: Money): boolean {
  if (!draft.vat_breakdown.length) return false;
  const total = cents(draft.total, money);
  return total !== null && total !== expectedTotal(draft, money);
}

/** The fields the form shows a refusal beside, besides the due date (only while unpaid) and the lines' own. */
const SHOWN_FIELDS = new Set(['supplier_name', 'supplier_tax_id', 'number', 'issue_date', 'category', 'vat_breakdown', 'withholding_rate', 'withholding_amount', 'total']);
const LINE_FIELD = /^vat_breakdown\.(\d+)\.(?:base|rate|tax)$/;

function shownBeside(field: string, draft: ExpenseDraft): boolean {
  const line = LINE_FIELD.exec(field);
  if (line) return Number(line[1]) < draft.vat_breakdown.length;
  return field === 'due_date' ? !draft.paid : SHOWN_FIELDS.has(field);
}

/** The messages of the refusals no field of the form for `draft` can show. */
export function unplacedErrors(errors: Record<string, string>, draft: ExpenseDraft): string[] {
  return Object.entries(errors).filter(([field]) => !shownBeside(field, draft)).map(([, message]) => message);
}
