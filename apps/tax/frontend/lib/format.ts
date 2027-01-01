// How the tax screens show a rate and a day in the reader's language. A rate is the platform's `formatPercent` with
// two decimals; `@erplora/ui` has no calendar-day formatter yet (asked for in apps/tax/UI-REQUESTS.md), so the day is
// written here until it has one. Pages never format by hand: they call these.
import { formatPercent as percentText } from '@erplora/ui/components';

const dates = new Map<string, Intl.DateTimeFormat>();

function dateIn(locale: string): Intl.DateTimeFormat {
  let found = dates.get(locale);
  if (!found) {
    // UTC: a rule's day is a calendar date, never shifted by the device's time zone.
    const options: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeZone: 'UTC' };
    try {
      found = new Intl.DateTimeFormat(locale, options);
    } catch {
      found = new Intl.DateTimeFormat('en', options);
    }
    dates.set(locale, found);
  }
  return found;
}

/** A tax rate in % (the server's decimal string) as the reader writes it: «21,00 %», «21.00%». */
export function formatPercent(rate: string | number, locale: string): string {
  return percentText(rate, locale, { decimals: 2 });
}

/** A calendar day (`YYYY-MM-DD`) in the reader's language; empty for none, as it came if not a date. */
export function formatDate(day: string | null | undefined, locale: string): string {
  if (!day) return '';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(day) ? new Date(`${day}T00:00:00Z`) : new Date(Number.NaN);
  return Number.isNaN(date.getTime()) ? day : dateIn(locale).format(date);
}
