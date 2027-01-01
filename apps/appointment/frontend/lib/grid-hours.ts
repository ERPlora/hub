import type { AppointmentRow } from '../../../../frontend/generated/operation-types/appointment';
import { dayOf, minutesOf, wallLength } from './clock';

/** Whole hours of a day, from `start` up to `end`. */
export interface HourSpan {
  start: number;
  end: number;
}

/** The hours the day grid draws: the calendar's, stretched to the whole hours that hold every appointment of `day`,
 *  up to midnight. */
export function drawnHours(day: string, calendar: HourSpan, appointments: AppointmentRow[]): HourSpan {
  let { start, end } = calendar;
  for (const row of appointments) {
    if (dayOf(row.start) !== day) continue;
    const from = minutesOf(row.start);
    const to = from + wallLength(row.start, row.end, row.duration_minutes);
    start = Math.min(start, Math.floor(from / 60));
    end = Math.max(end, Math.min(24, Math.ceil(to / 60)));
  }
  return { start, end };
}
