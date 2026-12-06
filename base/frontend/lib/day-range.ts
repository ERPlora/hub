// Days of a period («1–5 dic 2026»), in the person's language. A day has no zone: it is formatted in UTC, so no clock
// moves it to the day before.
import { isoDay } from './home-dates';

const formats = new Map<string, Intl.DateTimeFormat>();

function format(locale: string): Intl.DateTimeFormat {
  let found = formats.get(locale);
  if (!found) {
    found = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' });
    formats.set(locale, found);
  }
  return found;
}

/** The days from `from` to `to` (ISO, both included) as `locale` writes a range: one day once. */
export function dayRange(from: string, to: string, locale: string): string {
  const start = isoDay(from);
  const end = isoDay(to);
  if (!start || !end) return from === to ? from : `${from} – ${to}`;
  return format(locale).formatRange(start, end);
}
