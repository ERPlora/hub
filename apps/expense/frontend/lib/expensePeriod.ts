import type { BalancePeriod } from '../operations/expense';

export type ExpensePeriodKind = 'month' | 'quarter' | 'half' | 'year';

/** The list's choice of no period: every issue date, and documents without one yet. */
export const ALL_DATES = 'all';

export interface ExpensePeriodSelection {
  kind: ExpensePeriodKind;
  year: number;
  index: number;
  period: BalancePeriod;
  date_from: string;
  date_to: string;
}

const MONTHS = { month: 1, quarter: 3, half: 6, year: 12 } as const;
const pad = (value: number) => String(value).padStart(2, '0');

function firstMonth(selection: Pick<ExpensePeriodSelection, 'kind' | 'index'>): number {
  if (selection.kind === 'month') return selection.index;
  if (selection.kind === 'quarter') return (selection.index - 1) * 3 + 1;
  if (selection.kind === 'half') return (selection.index - 1) * 6 + 1;
  return 1;
}

function code(kind: ExpensePeriodKind, year: number, index: number): string {
  if (kind === 'month') return `${year}-${pad(index)}`;
  if (kind === 'quarter') return `${year}-Q${index}`;
  if (kind === 'half') return `${year}-H${index}`;
  return String(year);
}

export function expensePeriod(kind: ExpensePeriodKind, year: number, index = 1): ExpensePeriodSelection {
  const month = firstMonth({ kind, index });
  const endMonth = month + MONTHS[kind] - 1;
  const lastDay = new Date(Date.UTC(year, endMonth, 0)).getUTCDate();
  return {
    kind, year, index, period: code(kind, year, index) as BalancePeriod,
    date_from: `${year}-${pad(month)}-01`,
    date_to: `${year + Math.floor((endMonth - 1) / 12)}-${pad((endMonth - 1) % 12 + 1)}-${pad(lastDay)}`,
  };
}

export function currentExpensePeriod(today = new Date()): ExpensePeriodSelection {
  return expensePeriod('month', today.getFullYear(), today.getMonth() + 1);
}

export function moveExpensePeriod(selection: ExpensePeriodSelection, amount: number): ExpensePeriodSelection {
  if (selection.kind === 'year') return expensePeriod('year', selection.year + amount);
  const absolute = selection.year * 12 + firstMonth(selection) - 1 + MONTHS[selection.kind] * amount;
  const year = Math.floor(absolute / 12);
  const month = (absolute % 12 + 12) % 12 + 1;
  const index = selection.kind === 'month' ? month : Math.floor((month - 1) / MONTHS[selection.kind]) + 1;
  return expensePeriod(selection.kind, year, index);
}

export function changeExpensePeriodKind(
  selection: ExpensePeriodSelection,
  kind: ExpensePeriodKind,
): ExpensePeriodSelection {
  const now = currentExpensePeriod();
  const month = selection.kind === 'year' ? (selection.year === now.year ? now.index : 1) : firstMonth(selection);
  const index = kind === 'month' ? month : Math.floor((month - 1) / MONTHS[kind]) + 1;
  return expensePeriod(kind, selection.year, index);
}

function namedPeriod(period: string): ExpensePeriodSelection | undefined {
  const current = currentExpensePeriod();
  if (period === 'this_month') return current;
  if (period === 'last_month') return moveExpensePeriod(current, -1);
  if (period === 'this_quarter') return changeExpensePeriodKind(current, 'quarter');
  if (period === 'this_year') return changeExpensePeriodKind(current, 'year');
  const match = /^(\d{4})(?:-(0[1-9]|1[0-2]|Q[1-4]|H[12]))?$/.exec(period);
  if (!match) return undefined;
  const part = match[2] ?? '';
  const kind = part.startsWith('Q') ? 'quarter' : part.startsWith('H') ? 'half' : part ? 'month' : 'year';
  const index = part.startsWith('Q') || part.startsWith('H') ? Number(part.slice(1)) : Number(part || 1);
  return expensePeriod(kind, Number(match[1]), index);
}

function datedPeriod(from: string, to: string): ExpensePeriodSelection | undefined {
  const match = /^(\d{4})-(\d{2})-01$/.exec(from);
  if (!match) return undefined;
  const year = Number(match[1]);
  const month = Number(match[2]);
  for (const kind of ['month', 'quarter', 'half', 'year'] as const) {
    const index = kind === 'month' ? month : Math.floor((month - 1) / MONTHS[kind]) + 1;
    const candidate = expensePeriod(kind, year, index);
    if (candidate.date_from === from && candidate.date_to === to) return candidate;
  }
  return undefined;
}

export function readExpensePeriod(period?: string, dateFrom?: string, dateTo?: string): ExpensePeriodSelection {
  return (period && namedPeriod(period)) || (dateFrom && dateTo && datedPeriod(dateFrom, dateTo)) || currentExpensePeriod();
}
