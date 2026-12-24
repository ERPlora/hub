// What the notebook's header says of the data it was opened with, after its name: its filters as the list showed them
// («Payment: Card»), or, for data that came without them, each filter's value. Its days are the report's period, said
// beside it.
import { dayRange } from '../../../../base/frontend/lib/day-range';
import { isoDay } from '../../../../base/frontend/lib/home-dates';
import type { SourceOut } from '../operations';

export function sourceValues(source: SourceOut, locale: string): string {
  if (source.shown.length) return source.shown.join(' · ');
  const filters = Object.entries(source.params).filter(([name]) => !source.dates.includes(name));
  const values = filters.flatMap(([, value]) => (Array.isArray(value) ? value : [value])).map(String);
  return values.map((value) => (isoDay(value) ? dayRange(value, value, locale) : value)).join(' · ');
}
