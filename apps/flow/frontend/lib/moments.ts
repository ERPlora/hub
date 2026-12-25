// A day, a time or both as the date and time fields hold them, and as an automation keeps them (WORKBOOK FLOW-F10,
// FLOW-F11): a day and a time as they are, both together as an instant.
import { isoTime } from '@erplora/ui/components';

/** What is chosen with a date or time field: the types the catalog gives those data. */
export type Moment = 'date' | 'time' | 'date-time';

const MOMENTS: ReadonlySet<string> = new Set<Moment>(['date', 'time', 'date-time']);

export const momentOf = (type: string): Moment | undefined => (MOMENTS.has(type) ? (type as Moment) : undefined);

/** `at`, an instant, as a `DateTimeField` holds it, on the clock of whoever looks; empty when it is none. */
export function localOf(at: string): string {
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** The instant of what a `DateTimeField` holds; empty while it is not whole. */
export function instantOf(local: string): string {
  const date = new Date(local);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString();
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

/** `value` as the field of `moment` holds it, empty without one; `undefined` when it is something else (a datum of the
 *  automation, a date written another way), which that field cannot show. */
export function fieldMoment(moment: Moment, value: unknown): string | undefined {
  if (value === '' || value === null || value === undefined) return '';
  if (typeof value !== 'string') return undefined;
  if (moment === 'time') return isoTime(value) || undefined;
  if (moment === 'date') return DAY.test(value) && localOf(value) ? value : undefined;
  return (INSTANT.test(value) && localOf(value)) || undefined;
}
