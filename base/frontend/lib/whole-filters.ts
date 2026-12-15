// A list's filter of a whole number (a table's seats, a party, minutes): its two ends are text boxes, so «2,5» stays
// as typed. An end that is no whole number is said under its box and not asked for, never dropped unseen; the amount
// filters say theirs with `amountFilterErrors`.
import { type DataTableFilters, serverWhole } from '@erplora/ui/components';

/** A whole-number end as the query takes it: the number; nothing while it is empty or no whole number. */
export function wholeFilter(text: string | undefined): number | undefined {
  const read = serverWhole(text ?? '');
  return typeof read === 'number' ? read : undefined;
}

/** Under each of `ends` that holds no whole number, what it cannot be read as. */
export function wholeFilterErrors(values: DataTableFilters, ends: readonly string[], t: (key: string) => string): Record<string, string> {
  return Object.fromEntries(ends.filter((end) => typeof serverWhole(values[end] ?? '') === 'string').map((end) => [end, t('base.filter.notWhole')]));
}
