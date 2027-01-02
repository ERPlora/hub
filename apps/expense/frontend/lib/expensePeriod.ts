import type { BalanceOut } from '../../../../frontend/generated/operation-types/expense';

type CalendarKind = 'month' | 'quarter' | 'half' | 'year';
export type ExpensePeriodKind = CalendarKind | 'range';

/** The list's choice of no period: every issue date, and documents without one yet. */
export const ALL_DATES = 'all';

export interface ExpensePeriodSelection {
  kind: ExpensePeriodKind;
  year: number;
  index: number;
  period: BalanceOut['period'];
  date_from: string;
  date_to: string;
}

const MONTHS = { month: 1, quarter: 3, half: 6, year: 12 } as const;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const pad = (value: number) => String(value).padStart(2, '0');

function firstMonth(kind: CalendarKind, index: number): number {
  if (kind === 'month') return index;
  if (kind === 'year') return 1;
  return (index - 1) * MONTHS[kind] + 1;
}

function code(kind: CalendarKind, year: number, index: number): string {
  if (kind === 'month') return `${year}-${pad(index)}`;
  if (kind === 'quarter') return `${year}-Q${index}`;
  if (kind === 'half') return `${year}-H${index}`;
  return String(year);
}

export function expensePeriod(kind: CalendarKind, year: number, index = 1): ExpensePeriodSelection {
  const month = firstMonth(kind, index);
  const endMonth = month + MONTHS[kind] - 1;
  const lastDay = new Date(Date.UTC(year, endMonth, 0)).getUTCDate();
  return {
    kind, year, index, period: code(kind, year, index) as BalanceOut['period'],
    date_from: `${year}-${pad(month)}-01`,
    date_to: `${year + Math.floor((endMonth - 1) / 12)}-${pad((endMonth - 1) % 12 + 1)}-${pad(lastDay)}`,
  };
}

/** Any days, from `from` to `to` (`YYYY-MM-DD`), both included: its period is the ISO 8601 interval the server reads. */
export function expenseRange(from: string, to: string): ExpensePeriodSelection {
  return { kind: 'range', year: Number(from.slice(0, 4)), index: 1, period: `${from}/${to}` as BalanceOut['period'], date_from: from, date_to: to };
}

/** The month in course on `today` (`YYYY-MM-DD`, the business's: `useBusinessToday`). */
export function currentExpensePeriod(today: string): ExpensePeriodSelection {
  return expensePeriod('month', Number(today.slice(0, 4)), Number(today.slice(5, 7)));
}

export function moveExpensePeriod(selection: ExpensePeriodSelection, amount: number): ExpensePeriodSelection {
  if (selection.kind === 'range') return selection;
  if (selection.kind === 'year') return expensePeriod('year', selection.year + amount);
  const absolute = selection.year * 12 + firstMonth(selection.kind, selection.index) - 1 + MONTHS[selection.kind] * amount;
  const year = Math.floor(absolute / 12);
  const month = (absolute % 12 + 12) % 12 + 1;
  const index = selection.kind === 'month' ? month : Math.floor((month - 1) / MONTHS[selection.kind]) + 1;
  return expensePeriod(selection.kind, year, index);
}

/** The period on view seen by another kind: the one in course on `today` when the period on view holds it, and
 *  otherwise the one where the period on view starts. */
export function changeExpensePeriodKind(
  selection: ExpensePeriodSelection,
  kind: ExpensePeriodKind,
  today: string,
): ExpensePeriodSelection {
  if (kind === 'range') return expenseRange(selection.date_from, selection.date_to);
  const day = selection.date_from <= today && today <= selection.date_to ? today : selection.date_from;
  const month = Number(day.slice(5, 7));
  const index = kind === 'month' ? month : Math.floor((month - 1) / MONTHS[kind]) + 1;
  return expensePeriod(kind, Number(day.slice(0, 4)), index);
}

function namedPeriod(period: string, today: string): ExpensePeriodSelection | undefined {
  const current = currentExpensePeriod(today);
  if (period === 'this_month') return current;
  if (period === 'last_month') return moveExpensePeriod(current, -1);
  if (period === 'this_quarter') return changeExpensePeriodKind(current, 'quarter', today);
  if (period === 'this_year') return changeExpensePeriodKind(current, 'year', today);
  const range = /^([^/]+)\/([^/]+)$/.exec(period);
  if (range) return rangeOf(range[1], range[2]);
  const match = /^(\d{4})(?:-(0[1-9]|1[0-2]|Q[1-4]|H[12]))?$/.exec(period);
  if (!match) return undefined;
  const part = match[2] ?? '';
  const kind = part.startsWith('Q') ? 'quarter' : part.startsWith('H') ? 'half' : part ? 'month' : 'year';
  const index = part.startsWith('Q') || part.startsWith('H') ? Number(part.slice(1)) : Number(part || 1);
  return expensePeriod(kind, Number(match[1]), index);
}

function rangeOf(from: string, to: string): ExpensePeriodSelection | undefined {
  return DAY.test(from) && DAY.test(to) && from <= to ? expenseRange(from, to) : undefined;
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

/** What an address says of the period: its name and its dates, each when it has them. */
export interface ExpensePeriodAddress {
  period?: string;
  dateFrom?: string;
  dateTo?: string;
}

/** The period an address names, from `today` (`YYYY-MM-DD`, the business's): the month in course when it names none. */
export function readExpensePeriod(today: string, { period, dateFrom, dateTo }: ExpensePeriodAddress = {}): ExpensePeriodSelection {
  const dated = dateFrom && dateTo && (datedPeriod(dateFrom, dateTo) || rangeOf(dateFrom, dateTo));
  return (period && namedPeriod(period, today)) || dated || currentExpensePeriod(today);
}
