// When the last message of a conversation came, as a list of conversations says it: the time if it is today,
// «Yesterday», or the date, on the business's clock, so a tablet on another zone does not move a message by a day.
import { formatDateTime } from '@erplora/ui/components';

import { todayIn } from './zone';

export interface ListTimeOptions {
  /** The reader's language (`en`, `es`). */
  locale: string;
  /** «Yesterday», already translated. */
  yesterday: string;
  /** The business's IANA zone; `undefined` until it answers (the device's meanwhile). */
  timeZone: string | undefined;
  now?: Date;
}

/** The calendar day before `day` (`YYYY-MM-DD`), month and year boundaries included. */
function dayBefore(day: string): string {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, date - 1)).toISOString().slice(0, 10);
}

export function listTime(value: string | null | undefined, options: ListTimeOptions): string {
  if (!value) return '';
  const instant = new Date(value);
  if (Number.isNaN(instant.getTime())) return value;
  const { locale, timeZone } = options;
  const day = todayIn(timeZone, instant);
  const today = todayIn(timeZone, options.now ?? new Date());
  if (day === today) return formatDateTime(instant, locale, { timeZone, only: 'time' });
  if (day === dayBefore(today)) return options.yesterday;
  return formatDateTime(instant, locale, { timeZone, only: 'day' });
}
