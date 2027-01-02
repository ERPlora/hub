// What the revenue panel of the Home and the revenue report say of `invoice.invoice.revenue` and its breakdown
// (INVOICE-F44, F45). Days travel as `YYYY-MM-DD` on the business's calendar and are read in UTC, so no device clock
// moves them to the day before.
import type { ChartSeries, StatCardTrend } from '@erplora/ui/components';

import type { RevenueBreakdownOut, RevenueOut } from '../../../../frontend/generated/operation-types/invoice';
import type { Translate } from '../composables/useT';

export const PERIODS = ['this_month', 'last_month', 'this_quarter', 'this_year'] as const;

/** The colour of revenue in every chart and figure card (Sales'), and the slate of the period before. */
const REVENUE_TONE = 1;
const BEFORE_TONE = 6;

const dayOf = (value: string): Date => new Date(`${value}T00:00:00Z`);

function written(value: string, locale: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...options }).format(dayOf(value));
}

/** The month of a day, whole («diciembre», «December»). */
export const monthName = (value: string, locale: string): string => written(value, locale, { month: 'long' });

/** The name of the tax the business charges («IVA», «VAT», «IGIC»). */
export const taxName = (revenue: { tax_kind: string }, t: Translate): string => t(`invoice.revenue.taxKinds.${revenue.tax_kind}`);

/** «Revenue of December». */
export const panelTitle = (revenue: RevenueOut, locale: string, t: Translate): string =>
  t('invoice.revenue.panelTitle', { month: monthName(revenue.date_from, locale) });

/** «Without VAT · 1 to 18»: the tax left out and the days counted so far. */
export const panelNote = (revenue: RevenueOut, t: Translate): string =>
  t('invoice.revenue.panelNote', { tax: taxName(revenue, t), from: dayOf(revenue.date_from).getUTCDate(), to: dayOf(revenue.up_to).getUTCDate() });

/** Nothing issued in the period yet; a rectification alone is something to show. */
export const isEmpty = (revenue: RevenueOut): boolean => revenue.documents === 0 && revenue.base === 0 && revenue.total === 0;

function comparedWith(revenue: RevenueOut, locale: string): { kind: 'month' | 'quarter' | 'year'; previous?: string } {
  const before = revenue.previous?.date_from ?? revenue.date_from;
  if (revenue.period === 'this_quarter') return { kind: 'quarter' };
  if (revenue.period === 'this_year') return { kind: 'year', previous: written(before, locale, { year: 'numeric' }) };
  return { kind: 'month', previous: monthName(before, locale) };
}

/** The change against the same stretch of the period before, with its direction; none without one. */
export function trendOf(revenue: RevenueOut, locale: string, t: Translate): StatCardTrend | undefined {
  if (revenue.change === null || revenue.previous === null) return undefined;
  const { kind, previous } = comparedWith(revenue, locale);
  const named = previous === undefined ? {} : { previous };
  if (revenue.change === 0) return { direction: 'flat', label: t(`invoice.revenue.flat.${kind}`, named) };
  const change = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(Math.abs(revenue.change) / 100);
  return { direction: revenue.change > 0 ? 'up' : 'down', label: t(`invoice.revenue.trend.${kind}`, { change, ...named }) };
}

const padded = (values: readonly number[], length: number): (number | null)[] => [
  ...values,
  ...Array<null>(Math.max(0, length - values.length)).fill(null),
];

const daysIn = (from: string, to: string): number => Math.round((dayOf(to).getTime() - dayOf(from).getTime()) / 86_400_000) + 1;

/** The running revenue of the period day by day up to today, against the whole period before. */
export function dailyChart(revenue: RevenueOut, locale: string): { labels: string[]; series: ChartSeries[] } {
  const { previous } = revenue;
  const length = Math.max(daysIn(revenue.date_from, revenue.date_to), previous?.daily.length ?? 0);
  const series: ChartSeries[] = [{ label: monthName(revenue.date_from, locale), tone: REVENUE_TONE, values: padded(revenue.daily, length) }];
  if (previous) series.push({ label: monthName(previous.date_from, locale), tone: BEFORE_TONE, values: padded(previous.daily, length) });
  return { labels: Array.from({ length }, (_, day) => String(day + 1)), series };
}

/** «1–18 de diciembre de 2026»: the days counted, as the person's language writes a range. */
export function rangeText(revenue: { date_from: string; up_to: string }, locale: string): string {
  const format = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });
  return format.formatRange(dayOf(revenue.date_from), dayOf(revenue.up_to));
}

/** The last twelve months by their short names, the period's own (the last) highlighted. */
export function monthsChart(breakdown: RevenueBreakdownOut, locale: string, t: Translate) {
  return {
    labels: breakdown.months.map((item) => written(item.month, locale, { month: 'short' }).replace('.', '')),
    series: [{ label: t('invoice.revenue.report.byMonth'), tone: REVENUE_TONE, values: breakdown.months.map((item) => item.base) }] as ChartSeries[],
    highlight: breakdown.months.length - 1,
  };
}
