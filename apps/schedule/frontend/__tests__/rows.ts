// Rows of the schedule app's lists, as the server answers them, for the tests of its screens.
import type { OverrideOut, SpecialDayOut, WeekDayOut } from '../../../../frontend/generated/operation-types/schedule';

const NINE_TO_SIX = [{ open_time: '09:00:00', close_time: '18:00:00' }];

/** A day of the week (0 = Monday), open from nine to six unless said. */
export const weekDay = (weekday: WeekDayOut['weekday'], over: Partial<WeekDayOut> = {}): WeekDayOut => ({
  weekday,
  name: '',
  id: `d${weekday}`,
  is_set: true,
  is_closed: false,
  intervals: NINE_TO_SIX,
  ...over,
});

/** A special day, Christmas closed and every year unless said. */
export const specialDay = (id: string, over: Partial<SpecialDayOut> = {}): SpecialDayOut => ({
  id,
  date: '2026-12-25',
  name: 'Christmas',
  is_closed: true,
  recurring_yearly: true,
  notes: '',
  intervals: [],
  ...over,
});

/** A temporary change, a closed week of holidays unless said. */
export const override = (id: string, over: Partial<OverrideOut> = {}): OverrideOut => ({
  id,
  start_date: '2026-08-01',
  end_date: '2026-08-07',
  reason: 'Holidays',
  is_closed: true,
  intervals: [],
  ...over,
});
