// The days of the week as the assistant's model is told them: beside every date it reads and in the calendar of the next
// days, since it gets them wrong when it works them out. What it sends back so is read without them.
import { DAY_MS, isoDay } from './home-dates';
import { todayIn } from './zone';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DATE = /^([1-9]\d{3}-\d{2}-\d{2})(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/;
const TOLD = new RegExp(`^(.+) \\((${DAYS.join('|')})\\)$`);

/** The day of the week of a date or a moment, as it is written; nothing for any other text. */
function dayOf(text: string): string | undefined {
  const day = isoDay(DATE.exec(text)?.[1] ?? '');
  return day && DAYS[(day.getUTCDay() + 6) % 7];
}

/** `2027-01-13` → `2027-01-13 (Wed)`, and a moment the same; any other text, as it is. */
export function withDay(text: string): string {
  const day = dayOf(text);
  return day ? `${text} (${day})` : text;
}

/** `2` → `2 (Wed)`: a day of the week by its number, from Monday 0 or, as ISO 8601 numbers it, from Monday 1. */
export function weekdayTold(day: number, numbered: 'weekday' | 'iso_weekday'): string | number {
  const name = DAYS[numbered === 'weekday' ? day : day - 1];
  return name ? `${day} (${name})` : day;
}

/** `text`, a date or a day of the week written as it was told, as the API takes it; any other text, as it is. A date
 *  sent with a day that is not its own is an error for the model: it worked one of the two out. */
function untold(text: string): string | number {
  const [, told, said] = TOLD.exec(text) ?? [];
  if (told === undefined) return text;
  if (/^\d$/.test(told)) return Number(told);
  const day = dayOf(told);
  if (day && day !== said) {
    throw new Error(`${told} is a ${day}, not a ${said}: nothing was done. Take the date from what you read or from the days in your instructions.`);
  }
  return day ? told : text;
}

/** `value`, what the model sends, with each date and day of the week as the API takes it (`untold`), at any depth. */
export function withoutDays<T>(value: T): T;
export function withoutDays(value: unknown): unknown {
  if (typeof value === 'string') return untold(value);
  if (Array.isArray(value)) return value.map((item) => withoutDays<unknown>(item));
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, withoutDays<unknown>(item)]));
}

/** How many days after today are told: on any day, all the days of next week are among them. */
const NEXT_DAYS = 14;

/** The dates of the days people name without one, from `today` (`2026-12-31`): yesterday, tomorrow, the next days and
 *  this week and the next. */
export function calendarOf(today: string): string {
  const midnight = Date.parse(today);
  const at = (ahead: number): string => withDay(todayIn('UTC', new Date(midnight + ahead * DAY_MS)));
  const monday = -((new Date(midnight).getUTCDay() + 6) % 7);
  const later = Array.from({ length: NEXT_DAYS - 1 }, (_, index) => at(index + 2)).join(', ');
  return (
    `Yesterday was ${at(-1)}. Today is ${at(0)}, tomorrow ${at(1)}, then ${later}. ` +
    `This week goes from ${at(monday)} to ${at(monday + 6)} and next week from ${at(monday + 7)} to ${at(monday + 13)}.`
  );
}
