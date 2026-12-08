// What «Analyze» of a list opens a report with: the list's days, those of its filter of days, as the report's period;
// the rest of its filters stay the data's own.
import type { DataTableColumn } from '@erplora/ui/components';

import type { ReportCreateIn } from '../operations';

export type ReportPeriod = Pick<ReportCreateIn, 'period' | 'period_from' | 'period_to'>;
type Params = Record<string, unknown>;

/** `params` of a list, and the report's period: the list's days (`dates`, the names of its two ends) with both set are
 *  the period. A range open at one end stays a filter, which no period says. A list without dates sends no period. */
export function reportPeriod(params: Params, dates?: readonly [string, string]): { params: Params; period: ReportPeriod } {
  if (!dates) return { params, period: {} };
  const [from, to] = dates.map((name) => params[name]);
  if (!from || !to) return { params, period: { period: '' } };
  const rest = Object.fromEntries(Object.entries(params).filter(([name]) => !dates.includes(name)));
  return { params: rest, period: { period: 'custom', period_from: String(from), period_to: String(to) } };
}

/** The names of the two filters of the list's first range of days: its own, else its column's with `_from`/`_to`. */
export function dateKeys(columns: readonly DataTableColumn<never>[]): [string, string] | undefined {
  const dated = columns.find((column) => column.filter?.type === 'daterange');
  if (!dated || dated.filter?.type !== 'daterange') return undefined;
  const key = dated.filter.key ?? dated.key;
  return dated.filter.keys ? [dated.filter.keys[0], dated.filter.keys[1]] : [`${key}_from`, `${key}_to`];
}
