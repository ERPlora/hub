// How the schedule screens paint an opening span and a calendar day (pages never format by hand). A time
// is the business's wall clock (`HH:MM:SS` on the wire), painted by `formatTimeOfDay`: the clock of the
// reader's language (24 hours in Spanish, AM/PM in English), the same text its time field shows. A
// calendar day (`YYYY-MM-DD`) is a day, not an instant: painted in UTC so the device's zone never moves it.
import { formatTimeOfDay } from '@erplora/ui/components';

const DASH = '—';

const dateFormats = new Map<string, Intl.DateTimeFormat>();

function dateFormat(locale: string): Intl.DateTimeFormat {
  let found = dateFormats.get(locale);
  if (!found) {
    const options: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' };
    try {
      found = new Intl.DateTimeFormat(locale, options);
    } catch {
      found = new Intl.DateTimeFormat('en', options);
    }
    dateFormats.set(locale, found);
  }
  return found;
}

/** An interval: «10:00–14:00», «10:00 AM–2:00 PM». */
export function formatSpan(open: string, close: string, locale: string): string {
  return `${formatTimeOfDay(open, locale)}–${formatTimeOfDay(close, locale)}`;
}

/** A calendar day (`YYYY-MM-DD`) in the reader's order (`25/12/2026`, `12/25/2026`); none is a dash. */
export function formatDate(value: string | null | undefined, locale: string): string {
  if (!value) return DASH;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? value : dateFormat(locale).format(date);
}
