// Each filter a list has set, as the list shows it («Payment: Card», by the method's name in the person's language,
// never its key): what the heading of a downloaded PDF says, and the header of a report opened from the list.
import type {
  DataTableColumnFilter,
  DataTableDateRangeFilter,
  DataTableFilterField,
  DataTableFilters,
  DataTableRangeFilter,
} from '@erplora/ui/components';

import { dayRange } from './day-range';

export interface FilterTextOptions {
  locale: string;
  t: (key: string) => string;
  /** The names the person saw of the values a lookup offered, by value. */
  labels?: Readonly<Record<string, string>>;
  /** Say a range of days with both ends too: a report takes it as its period, a downloaded file has none. */
  days?: boolean;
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
      return options.labels?.[value] ?? (filter.selected?.value === value ? filter.selected.label : value);
    case 'boolean':
      return options.t(value === 'true' ? 'base.analyze.yes' : 'base.analyze.no');
    case 'date':
      return dayRange(value, value, options.locale);
    default:
      return value;
  }
}

/** A range by its ends; one of days with both only with `days`, since a report takes it as its period instead. */
function rangeText(field: Filtered<DataTableRangeFilter | DataTableDateRangeFilter>, filters: DataTableFilters, options: FilterTextOptions): string | undefined {
  const key = field.filter.key ?? field.key;
  const [from, to] = (field.filter.keys ?? [`${key}_from`, `${key}_to`]).map((name) => filters[name]?.trim());
  const days = field.filter.type === 'daterange';
  const shown = (value: string) => (days ? dayRange(value, value, options.locale) : value);
  if (from && to && days) return options.days ? `${field.label}: ${dayRange(from, to, options.locale)}` : undefined;
  if (from && to) return `${field.label}: ${from} – ${to}`;
  if (from) return `${field.label} ≥ ${shown(from)}`;
  return to ? `${field.label} ≤ ${shown(to)}` : undefined;
}
