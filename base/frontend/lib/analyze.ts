// What «Analyze» of a list opens a report with: the list's days as the report's period, and each filter as the list
// shows it, for the notebook's header («Payment: Card», by the method's name in the person's language, never its key).
import type {
  DataTableColumnFilter,
  DataTableDateRangeFilter,
  DataTableFilterField,
  DataTableFilters,
  DataTableRangeFilter,
} from '@erplora/ui/components';
import type { InputOf } from '@erplora/ui/sdk';

import { dayRange } from './day-range';

type ReportCreate = InputOf<'reports.report.create'>;
export type PeriodKey = NonNullable<ReportCreate['period']>;
export type ReportPeriod = Pick<ReportCreate, 'period' | 'period_from' | 'period_to'>;
type Params = Record<string, unknown>;

/** `params` of a list, and the report's period: the list's days (`dates`, the names of its two ends) are the period,
 *  or its named period (`rolling`) while that rules, so «Today» is today when the report is opened again. A range open
 *  at one end stays a filter, which no period says. A list without dates sends no period. */
export function reportPeriod(params: Params, dates?: readonly [string, string], rolling?: PeriodKey): { params: Params; period: ReportPeriod } {
  if (!dates) return { params, period: {} };
  const [from, to] = dates.map((name) => params[name]);
  const rest = Object.fromEntries(Object.entries(params).filter(([name]) => !dates.includes(name)));
  if (rolling !== undefined) return { params: rest, period: { period: rolling } };
  if (from && to) return { params: rest, period: { period: 'custom', period_from: String(from), period_to: String(to) } };
  return { params, period: { period: '' } };
}

export interface FilterTextOptions {
  locale: string;
  t: (key: string) => string;
  /** The names the person saw of the values a lookup offered, by value. */
  labels?: Readonly<Record<string, string>>;
}

/** A column with its filter, or a filter of its own (`filterFields`). */
interface Named {
  key: string;
  label: string;
  filter?: DataTableColumnFilter;
}
interface Filtered<F extends DataTableColumnFilter = DataTableColumnFilter> {
  key: string;
  label: string;
  filter: F;
}

/** Each filter of `filters` as the list shows it, in the order of its `fields`. */
export function filterTexts(fields: readonly (Named | DataTableFilterField)[], filters: DataTableFilters, options: FilterTextOptions): string[] {
  return fields.flatMap((field) => {
    const filter = 'type' in field ? field : field.filter;
    const text = filter ? textOf({ key: field.key, label: field.label, filter }, filters, options) : undefined;
    return text ? [text] : [];
  });
}

/** «Payment: Card», as a filter chip names a filter by its column. */
function textOf(field: Filtered, filters: DataTableFilters, options: FilterTextOptions): string | undefined {
  const { filter } = field;
  if (filter.type === 'range' || filter.type === 'daterange') return rangeText({ ...field, filter }, filters, options);
  const value = filters[filter.key ?? field.key]?.trim();
  return value ? `${field.label}: ${valueText(filter, value, options)}` : undefined;
}

function valueText(filter: DataTableColumnFilter, value: string, options: FilterTextOptions): string {
  switch (filter.type) {
    case 'select':
      return filter.options?.find((option) => option.value === value)?.label ?? value;
    case 'lookup':
      return options.labels?.[value] ?? value;
    case 'boolean':
      return options.t(value === 'true' ? 'base.analyze.yes' : 'base.analyze.no');
    case 'date':
      return dayRange(value, value, options.locale);
    default:
      return value;
  }
}

/** A range by its ends; one of days with both is the report's period, so it is not said here. */
function rangeText(field: Filtered<DataTableRangeFilter | DataTableDateRangeFilter>, filters: DataTableFilters, options: FilterTextOptions): string | undefined {
  const key = field.filter.key ?? field.key;
  const [from, to] = (field.filter.keys ?? [`${key}_from`, `${key}_to`]).map((name) => filters[name]?.trim());
  const days = field.filter.type === 'daterange';
  const shown = (value: string) => (days ? dayRange(value, value, options.locale) : value);
  if (from && to) return days ? undefined : `${field.label}: ${from} – ${to}`;
  if (from) return `${field.label} ≥ ${shown(from)}`;
  return to ? `${field.label} ≤ ${shown(to)}` : undefined;
}
