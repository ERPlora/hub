// The days of the week as the assistant's model is told them: beside every date it reads and in the calendar of the next
// days, since it gets them wrong when it works them out. What it sends back so is read without them.
import { DAY_MS, isoDay } from './home-dates';
import { todayIn } from './zone';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DATE = /^([1-9]\d{3}-\d{2}-\d{2})(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/;
const TOLD = new RegExp(`^(.+) \\((?:${DAYS.join('|')})\\)$`);

/** `2027-01-13` → `2027-01-13 (Wed)`, and a moment the same, by the day it is written with; any other text, as it is. */
export function withDay(text: string): string {
  const day = isoDay(DATE.exec(text)?.[1] ?? '');
  return day ? `${text} (${DAYS[(day.getUTCDay() + 6) % 7]})` : text;
}

/** `2` → `2 (Wed)`: a day of the week by its number, from Monday 0 or, as ISO 8601 numbers it, from Monday 1. */
export function weekdayTold(day: number, numbered: 'weekday' | 'iso_weekday'): string | number {
  const name = DAYS[numbered === 'weekday' ? day : day - 1];
  return name ? `${day} (${name})` : day;
}

/** `value`, what the model sends, with each date and day of the week as the API takes it when it is written as it was
 *  told. */
export function withoutDays<T>(value: T): T;
export function withoutDays(value: unknown): unknown {
  if (typeof value === 'string') {
    const told = TOLD.exec(value)?.[1];
    if (told === undefined) return value;
    if (/^\d$/.test(told)) return Number(told);
    return DATE.test(told) ? told : value;
  }
  if (Array.isArray(value)) return value.map((item) => withoutDays<unknown>(item));
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, withoutDays<unknown>(item)]));
}

const weekday = new Intl.DateTimeFormat('en', { weekday: 'long', timeZone: 'UTC' });

/** `Wednesday 2026-12-30`. */
export const namedDay = (day: string): string => `${weekday.format(new Date(day))} ${day}`;

/** The `count` days after `today` (`2026-12-30`), each with its name. */
export function nextDays(today: string, count: number): string[] {
  return Array.from({ length: count }, (_, ahead) => namedDay(todayIn('UTC', new Date(Date.parse(today) + (ahead + 1) * DAY_MS))));
}
