import type { PeriodKey } from '../operations';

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
