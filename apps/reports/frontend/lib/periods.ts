import { dayRange } from '../../../../base/frontend/lib/day-range';
import type { PeriodKey, ReportOut, ReportPeriod } from '../operations';

export const PERIOD_KEYS: readonly PeriodKey[] = [
  'today',
  'yesterday',
  'last_7_days',
  'last_30_days',
  'this_week',
  'last_week',
  'this_month',
  'last_month',
  'this_year',
  'last_year',
  'custom',
  '',
];

export function customPeriodError(period: PeriodKey, from: string, to: string): boolean {
  return period === 'custom' && (!from || !to || to < from);
}

/** A report's period as its chip says it: «This month», or the days of a custom one («1–5 Dec 2026»). */
export function periodText(report: Pick<ReportOut, 'period' | 'period_from' | 'period_to'>, t: (key: string) => string, locale: string): string {
  const { period, period_from: from, period_to: to } = report;
  if (period === 'custom' && from && to) return dayRange(from, to, locale);
  return t(`reports.periods.${period || 'all'}`);
}

export function samePeriod(one: ReportPeriod, other: ReportPeriod): boolean {
  return one.period === other.period && one.period_from === other.period_from && one.period_to === other.period_to;
}
