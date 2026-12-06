// How the time clock paints instants, days and durations (pages never format by hand). Every wall-clock
// time and calendar day is the BUSINESS's, not the device's: a manager checking the shop from abroad sees
// the day the employee clocked in. Each takes that zone (`useBusinessZone`, hub#779), required so that no
// screen forgets it: `undefined` until the business answers, and `Intl` then uses the device's, never a
// zone written here. A time is painted as the reader's language writes it (`formatTimeOfDay`), the text the
// correction's time field shows. Durations come from the server in seconds, as of its `as_of`, and run on from
// there with the page's clock.
import { formatTimeOfDay } from '@erplora/ui/components';

import { wallClockIn } from '../../../../base/frontend/lib/zone';

type Zone = string | undefined;

/** The reader's language and the business's zone a time is painted in. */
export interface Clock {
  locale: string;
  timeZone: Zone;
}

const DASH = '—';

/** `YYYY-MM-DD` and `HH:MM` of an instant on the business clock. */
function wallOf(ms: number, timeZone: Zone): { day: string; time: string } {
  const wall = wallClockIn(timeZone, ms);
  return { day: wall.slice(0, 10), time: wall.slice(11) };
}

const readable = (iso: string | null | undefined): number | null => {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
};

const whole = (n: number): number => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);
const pad2 = (n: number): string => String(n).padStart(2, '0');

/** The business time of an instant («5:30 PM», «17:30»); `''` when it is missing or unreadable. */
export function formatTime(iso: string | null | undefined, clock: Clock): string {
  const ms = readable(iso);
  if (ms === null) return '';
  return formatTimeOfDay(wallOf(ms, clock.timeZone).time, clock.locale);
}

/** Seconds as `h:mm` (`27120` → `7:32`). */
export function formatHm(seconds: number): string {
  const minutes = Math.floor(whole(seconds) / 60);
  return `${Math.floor(minutes / 60)}:${pad2(minutes % 60)}`;
}

/** Seconds as `h:mm:ss`, the running clock of an open day. */
export function formatHms(seconds: number): string {
  const s = whole(seconds);
  return `${Math.floor(s / 3600)}:${pad2(Math.floor((s % 3600) / 60))}:${pad2(s % 60)}`;
}

/** A server figure (`seconds` as of `asOf`) as it is at `now`: it runs on only while it `grows`. */
export function liveSeconds(seconds: number, asOf: string, now: number, grows: boolean): number {
  if (!grows) return seconds;
  const since = readable(asOf);
  return since === null ? seconds : seconds + whole((now - since) / 1000);
}

/** A business day `YYYY-MM-DD` as a short date («Tue, Oct 6», «mar, 6 oct»), read as a plain date. */
export function formatDay(day: string, locale: string): string {
  const [y, m, d] = day.split('-').map(Number);
  if (!y || !m || !d) return day;
  return new Intl.DateTimeFormat(locale, { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' })
    .format(new Date(Date.UTC(y, m - 1, d)))
    .replace(/\./g, '');
}

/** Business `YYYY-MM-DD` of an instant. */
export function localDate(iso: string, timeZone: Zone): string {
  return wallOf(Date.parse(iso), timeZone).day;
}

/** The business day and time of an instant («sáb, 21 nov · 21:00», «Sat, Nov 21 · 9:00 PM»); `—` when missing. */
export function formatDayTime(iso: string | null | undefined, clock: Clock): string {
  const ms = readable(iso);
  if (ms === null) return DASH;
  const { day, time } = wallOf(ms, clock.timeZone);
  return `${formatDay(day, clock.locale)} · ${formatTimeOfDay(time, clock.locale)}`;
}

/** The business time, with the day when it is not the day of the clock-in (a night shift); `—` when missing. */
export function timeOfDay(iso: string | null | undefined, workDate: string, clock: Clock): string {
  const ms = readable(iso);
  if (ms === null) return DASH;
  const { day, time } = wallOf(ms, clock.timeZone);
  const shown = formatTimeOfDay(time, clock.locale);
  if (day === workDate) return shown;
  const date = new Intl.DateTimeFormat(clock.locale, { timeZone: clock.timeZone, day: '2-digit', month: '2-digit' }).format(new Date(ms));
  return `${shown} (${date})`;
}

/** The value of a `datetime-local` field showing an instant in business time. */
export function toLocalInput(iso: string, timeZone: Zone): string {
  return wallClockIn(timeZone, Date.parse(iso));
}

/** The business month `YYYY-MM` of an instant. */
export function monthOf(ms: number, timeZone: Zone): string {
  return wallClockIn(timeZone, ms).slice(0, 7);
}

/** `count` months ending at `month`, newest first (49 = this month and the four years the law keeps). */
export function recentMonths(month: string, count: number): string[] {
  const [y, m] = month.split('-').map(Number);
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    const total = y * 12 + (m - 1) - i;
    out.push(`${Math.floor(total / 12)}-${pad2((total % 12) + 1)}`);
  }
  return out;
}

/** The first and last business days of a month, as the list's date filters take them. */
export function monthBounds(month: string): { date_from: string; date_to: string } {
  const [y, m] = month.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { date_from: `${month}-01`, date_to: `${month}-${pad2(last)}` };
}

/** A month in the reader's language, capitalised («October 2026», «Octubre de 2026»). */
export function monthLabel(month: string, locale: string): string {
  const [y, m] = month.split('-').map(Number);
  const label = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(
    new Date(Date.UTC(y, m - 1, 1)),
  );
  return label.charAt(0).toUpperCase() + label.slice(1);
}
