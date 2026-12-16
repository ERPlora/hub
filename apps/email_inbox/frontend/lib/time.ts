// When an email came, on the BUSINESS clock: as the inbox's list says it, the list of conversations' own time
// (`listTime`); as a thread says it, the time if it is today, the day of the week and the time for the six days before,
// or the date.
import { type DayOptions, type ListTimeOptions, shortDate, timeOfDay } from '../../../../base/frontend/lib/list-time';
import { todayIn } from '../../../../base/frontend/lib/zone';

export { listTime } from '../../../../base/frontend/lib/list-time';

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
  const day = todayIn(options.timeZone, instant);
  const today = todayIn(options.timeZone, options.now ?? new Date());
  const days = daysBetween(day, today);
  if (days < 0 || days >= 7) return shortDate(instant, options, day.slice(0, 4) !== today.slice(0, 4));
  const time = timeOfDay(instant, options);
  if (days === 0) return time;
  const weekday = new Intl.DateTimeFormat(options.locale || 'en', { weekday: 'short', timeZone: options.timeZone }).format(instant);
  return `${weekday.replace(/\.$/, '')} ${time}`;
}

/** The day (`16/12`, `12/16`) and the time (`8:00`, `8:00 AM`) a scheduled email leaves, on the business clock. */
export function scheduledFor(value: string, options: DayOptions): { day: string; time: string } {
  const instant = new Date(value);
  const day = new Intl.DateTimeFormat(options.locale || 'en', { day: '2-digit', month: '2-digit', timeZone: options.timeZone }).format(instant);
  return { day, time: timeOfDay(instant, options) };
}
