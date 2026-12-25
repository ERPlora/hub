// How the staff screens paint and read money, rates, calendar dates and wall-clock times (pages never
// format by hand). Money is whole minor units of the business's currency (`useBusinessMoney`, the
// platform's: its country's currency with the decimals the server counts it in, never the browser's Intl,
// which gives none to the forint), written with the platform's `formatMoney`: its thousands grouped from four
// digits on, as every screen writes them. Until the business answers an amount is a dash,
// never the euro by default nor guessed decimals. A calendar date (`YYYY-MM-DD`: a hire date, an absence, a
// schedule's validity) is a day, not an instant: painted in UTC so it never moves a day. A time is the
// business's wall clock (`HH:MM:SS` on the wire), painted by `formatTimeOfDay`, the text its time field shows.
import { decimalMark, formatTimeOfDay } from '@erplora/ui/components';

import type { Money } from '../../../../base/frontend/lib/money';

export type { Money };
export { formatMoney, useBusinessMoney } from '../../../../base/frontend/lib/money';

const DASH = '—';
/** The decimals of an amount while the currency is unknown. */
const UNKNOWN_DECIMALS = 2;

const dateFormats = new Map<string, Intl.DateTimeFormat>();

/** The decimals of an amount in `money`; two while it is unknown. */
const moneyDecimals = (money?: Money): number => money?.decimals ?? UNKNOWN_DECIMALS;

/** The symbol of `money` a till of that country prints («€», «zł», «¥»); `''` while it is unknown. */
export function currencySymbol(locale: string, money?: Money): string {
  if (!money) return '';
  return (
    new Intl.NumberFormat(locale, { style: 'currency', currency: money.currency, currencyDisplay: 'narrowSymbol' })
      .formatToParts(0)
      .find((part) => part.type === 'currency')?.value ?? money.currency
  );
}

/** Minor units as the figure a person types in a money field, with the decimals of `money` («12,50» in
 *  Spanish, «12.50» in English; «1500» in yen). */
export function moneyText(cents: number, locale: string, money?: Money): string {
  const decimals = moneyDecimals(money);
  return (cents / 10 ** decimals).toFixed(decimals).replace('.', decimalMark(locale));
}

/**
 * A money field back to whole minor units of `money`: a comma or a point marks the decimals, rounded to the
 * currency's (none in yen); empty is 0 (no rate). `null` when it is not a figure (grouped thousands
 * included: «1.250,50» is ambiguous, and the server takes minor units, so the person is asked to write the
 * figure plainly). The sign is kept: the server refuses a negative rate under its field.
 */
export function centsFromText(text: string, money?: Money): number | null {
  const trimmed = text.trim();
  if (trimmed === '') return 0;
  if (!/^-?\d+(?:[.,]\d+)?$/.test(trimmed)) return null;
  return Math.round(Number(trimmed.replace(',', '.')) * 10 ** moneyDecimals(money));
}

/** A percentage from the API («12.50») without trailing zeros, in the reader's decimal mark: «12,5 %». */
export function formatPercent(value: string | number, locale: string): string {
  const number = Number(value);
  if (!Number.isFinite(number)) return String(value);
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(number)} %`;
}

function dateFormat(locale: string): Intl.DateTimeFormat {
  let found = dateFormats.get(locale);
  if (!found) {
    found = new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
    dateFormats.set(locale, found);
  }
  return found;
}

/** A calendar day (`YYYY-MM-DD`) in the reader's order (`05/10/2026` in Spanish, `10/05/2026` in English). */
export function formatDate(value: string | null | undefined, locale: string): string {
  if (!value) return DASH;
  const iso = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return value;
  const date = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? value : dateFormat(locale).format(date);
}

/** A wall-clock time on the clock of `locale` («9:00 AM», «9:00»); nothing is `''`. */
export function formatTime(value: string | null | undefined, locale: string): string {
  return value ? formatTimeOfDay(value, locale) : '';
}

/** From one time to another: «9:00–13:00», «9:00 AM–1:00 PM». */
export function formatHours(from: string | null | undefined, to: string | null | undefined, locale: string): string {
  return `${formatTime(from, locale)}–${formatTime(to, locale)}`;
}

/** The days of a time-off request as the API gives them. */
export interface TimeOffDays {
  start_date: string;
  end_date: string;
  start_time: string | null;
  end_time: string | null;
  is_full_day: boolean;
}

/** The hours a time off of several days takes from each of them («11:00–14:00»); `null` for whole days or a single day. */
export function dailyHours(request: TimeOffDays, locale: string): string | null {
  const { start_date: first, end_date: last, start_time: from, end_time: to } = request;
  return request.is_full_day || first === last || !from || !to ? null : formatHours(from, to, locale);
}

/** Its first or last day, with the hour when it covers part of that single day («11/10/2026 9:00 AM»). Over several
 *  days the hours are each day's (`dailyHours`): beside the first and the last they would read as one long stretch. */
export function dayOfTimeOff(request: TimeOffDays, edge: 'start' | 'end', locale: string): string {
  const day = formatDate(request[`${edge}_date`], locale);
  const time = request[`${edge}_time`];
  return request.is_full_day || !time || request.start_date !== request.end_date ? day : `${day} ${formatTime(time, locale)}`;
}

/** A working day as the API gives it. */
export interface DaySpan {
  weekday: number;
  start_time: string;
  end_time: string;
  break_start: string | null;
  break_end: string | null;
}

/**
 * The week at a glance, one stretch per run of days in a row with the same hours, as opening hours are written:
 * «Mon–Fri 9:00 AM–6:00 PM (1:00 PM–2:00 PM)», «Sat 10:00 AM–2:00 PM». No day, a dash.
 */
export function hoursSummary(days: readonly DaySpan[], dayLabel: (weekday: number) => string, locale: string): string[] {
  if (!days.length) return [DASH];
  const runs: { first: number; last: number; hours: string }[] = [];
  for (const day of [...days].sort((a, b) => a.weekday - b.weekday)) {
    const pause = day.break_start && day.break_end ? ` (${formatHours(day.break_start, day.break_end, locale)})` : '';
    const hours = `${formatHours(day.start_time, day.end_time, locale)}${pause}`;
    const run = runs.at(-1);
    if (run && run.hours === hours && run.last === day.weekday - 1) run.last = day.weekday;
    else runs.push({ first: day.weekday, last: day.weekday, hours });
  }
  return runs.map(({ first, last, hours }) => `${dayLabel(first)}${last === first ? '' : `–${dayLabel(last)}`} ${hours}`);
}
