// When an email came, as the inbox's list says it, on the BUSINESS clock: the time if it is today, «Yesterday», or the
// date. The time of day is the library's (`formatTimeOfDay`), the same a time field shows.
import { formatTimeOfDay } from '@erplora/ui/components';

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

function shortDate(instant: Date, options: ListTimeOptions, withYear: boolean): string {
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
  if (day === today) {
    const time = part(instant, options.timeZone, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    return formatTimeOfDay(time, options.locale || 'en');
  }
  if (day === dayBefore(today)) return options.yesterday;
  return shortDate(instant, options, day.slice(0, 4) !== today.slice(0, 4));
}
