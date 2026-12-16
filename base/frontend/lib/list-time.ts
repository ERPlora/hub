// When a message came, as a list of conversations says it (the Chat's, the email inbox's): the time if it is today,
// «Yesterday», or the day and the month, with the year when it is not this year, on the business's clock, so a tablet on
// another zone does not move a message by a day. The time of day is the library's (`formatTimeOfDay`), the same a time
// field shows.
import { formatTimeOfDay } from '@erplora/ui/components';

import { todayIn, wallClockIn } from './zone';

export interface ListTimeOptions {
  /** The reader's language (`en`, `es`). */
  locale: string;
  /** «Yesterday», already translated. */
  yesterday: string;
  /** The business's IANA zone; `undefined` until it answers (the device's meanwhile). */
  timeZone: string | undefined;
  now?: Date;
}

export type DayOptions = Pick<ListTimeOptions, 'locale' | 'timeZone'>;

/** The calendar day before `day` (`YYYY-MM-DD`), month and year boundaries included. */
function dayBefore(day: string): string {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, date - 1)).toISOString().slice(0, 10);
}

/** The time of day of `instant` on the business's clock, in the reader's language. */
export function timeOfDay(instant: Date, options: DayOptions): string {
  return formatTimeOfDay(wallClockIn(options.timeZone, instant).slice(11), options.locale || 'en');
}

/** «30 nov», or «30 nov 2025» `withYear`, on the business's calendar. */
export function shortDate(instant: Date, options: DayOptions, withYear: boolean): string {
  const format: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', timeZone: options.timeZone };
  if (withYear) format.year = 'numeric';
  return new Intl.DateTimeFormat(options.locale || 'en', format).format(instant).replace(/\.$/, '').replace(/\.\s/, ' ');
}

export function listTime(value: string | null | undefined, options: ListTimeOptions): string {
  if (!value) return '';
  const instant = new Date(value);
  if (Number.isNaN(instant.getTime())) return value;
  const day = todayIn(options.timeZone, instant);
  const today = todayIn(options.timeZone, options.now ?? new Date());
  if (day === today) return timeOfDay(instant, options);
  if (day === dayBefore(today)) return options.yesterday;
  return shortDate(instant, options, day.slice(0, 4) !== today.slice(0, 4));
}
