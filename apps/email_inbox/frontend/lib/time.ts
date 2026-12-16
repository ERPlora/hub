// When an email came, on the BUSINESS clock: as the inbox's list says it, the time if it is today, «Yesterday», or the
// date; as a thread says it, the time if it is today, the day of the week and the time for the six days before, or the
// date. The time of day is the library's (`formatTimeOfDay`), the same a time field shows.
import { formatTimeOfDay } from '@erplora/ui/components';

import { wallClockIn } from '../../../../base/frontend/lib/zone';

export interface ListTimeOptions {
  /** The reader's language (`en`, `es`). */
  locale: string;
  /** «Yesterday», already translated. */
  yesterday: string;
  /** The business's IANA zone; `undefined` until it answers (the device's meanwhile). */
  timeZone: string | undefined;
  now?: Date;
}

function part(instant: Date, timeZone: string | undefined, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('en-CA', { ...options, timeZone }).format(instant);
}

/** `YYYY-MM-DD` of an instant on the business calendar. */
function dayOf(instant: Date, timeZone: string | undefined): string {
  return part(instant, timeZone, { year: 'numeric', month: '2-digit', day: '2-digit' });
}

function dayBefore(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
}

function shortDate(instant: Date, options: Pick<ListTimeOptions, 'locale' | 'timeZone'>, withYear: boolean): string {
  const format: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', timeZone: options.timeZone };
  if (withYear) format.year = 'numeric';
  return new Intl.DateTimeFormat(options.locale || 'en', format).format(instant).replace(/\.$/, '').replace(/\.\s/, ' ');
}

export function listTime(value: string | null | undefined, options: ListTimeOptions): string {
  if (!value) return '';
  const instant = new Date(value);
  if (Number.isNaN(instant.getTime())) return value;
  const day = dayOf(instant, options.timeZone);
  const today = dayOf(options.now ?? new Date(), options.timeZone);
  if (day === today) return formatTimeOfDay(wallClockIn(options.timeZone, instant).slice(11), options.locale || 'en');
  if (day === dayBefore(today)) return options.yesterday;
  return shortDate(instant, options, day.slice(0, 4) !== today.slice(0, 4));
}

export type ThreadTimeOptions = Pick<ListTimeOptions, 'locale' | 'timeZone' | 'now'>;

/** How many days of the business calendar go from `earlier` to `later` (both `YYYY-MM-DD`). */
function daysBetween(earlier: string, later: string): number {
  const utc = (day: string) => {
    const [y, m, d] = day.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((utc(later) - utc(earlier)) / 86_400_000);
}

export function threadTime(value: string, options: ThreadTimeOptions): string {
  const instant = new Date(value);
  if (Number.isNaN(instant.getTime())) return value;
  const day = dayOf(instant, options.timeZone);
  const today = dayOf(options.now ?? new Date(), options.timeZone);
  const days = daysBetween(day, today);
  if (days < 0 || days >= 7) return shortDate(instant, options, day.slice(0, 4) !== today.slice(0, 4));
  const time = formatTimeOfDay(wallClockIn(options.timeZone, instant).slice(11), options.locale || 'en');
  if (days === 0) return time;
  const weekday = new Intl.DateTimeFormat(options.locale || 'en', { weekday: 'short', timeZone: options.timeZone }).format(instant);
  return `${weekday.replace(/\.$/, '')} ${time}`;
}

/** The day (`16/12`, `12/16`) and the time (`8:00`, `8:00 AM`) a scheduled email leaves, on the business clock. */
export function scheduledFor(value: string, options: Pick<ListTimeOptions, 'locale' | 'timeZone'>): { day: string; time: string } {
  const instant = new Date(value);
  const locale = options.locale || 'en';
  const day = new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', timeZone: options.timeZone }).format(instant);
  return { day, time: formatTimeOfDay(wallClockIn(options.timeZone, instant).slice(11), locale) };
}
