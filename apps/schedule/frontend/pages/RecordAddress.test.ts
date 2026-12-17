// Schedules → Hours and Special days (SCHEDULE-F02, F04, F06): a day of the week, a special day and a temporary change
// open in their window over the list with an address of their own (`open=<id>&modal=record`, kept by the table; a day
// of the week by its number, 0 for Monday, and the temporary changes, the second view of their screen, with their
// prefix, `overrides.open`). A reload or a link opens them again, read by their id when the list does not show them.
// Only who may change the schedule opens one, as a tap on its row. The window carries «Copy link» and fills a phone's
// screen; «New» is the usual sheet, empty and without an address, and a day of the week is edited, never added.
import { afterEach, describe } from 'vitest';

import { MANAGER, EMPLOYEE, type MountOptions, mountSchedule, page } from '../__tests__/mount-schedule';
import { override, specialDay, weekDay } from '../__tests__/rows';
import DayHoursModal from '../components/DayHoursModal.vue';
import OverrideFormModal from '../components/OverrideFormModal.vue';
import OverridesList from '../components/OverridesList.vue';
import SpecialDayFormModal from '../components/SpecialDayFormModal.vue';
import SpecialDaysList from '../components/SpecialDaysList.vue';
import type { WeekOut } from '../operations';
import HoursPage from './HoursPage.vue';
import { itOpensItsRecordAtItsAddress } from '../../../../frontend/testing/record-window';

afterEach(() => {
  document.body.innerHTML = '';
});

const WEEK: WeekOut = { week_starts_on: 1, confirmed: true, timezone: 'Europe/Madrid', days: [0, 1, 2, 3, 4, 5, 6].map((d) => weekDay(d)) };
/** A day of the week as its window has it: named by its weekday. */
const named = (weekday: number) => ({ ...weekDay(weekday), id: String(weekday) });
const SPECIAL = [specialDay('sd1', { date: '2026-12-24', name: 'Christmas Eve' }), specialDay('sd2')];
const OVERRIDES = [override('o1'), override('o2', { start_date: '2026-09-01', end_date: '2026-09-15', reason: 'Summer' })];

describe('HoursPage: a day of the week open in its window has its own address', () => {
  itOpensItsRecordAtItsAddress({
    mount: async (options: MountOptions) => {
      const m = await mountSchedule(HoursPage, { path: '/schedule/hours', session: MANAGER, ...options });
      await m.live();
      await m.result('schedule.week.get', WEEK);
      return m;
    },
    rows: [named(0), named(1)],
    elsewhere: named(4),
    detail: '/api/schedule/week',
    query: () => ({}),
    answer: () => WEEK,
    link: (id) => `/schedule/hours?open=${id}&modal=record`,
    window: DayHoursModal,
    prop: 'day',
    reader: EMPLOYEE,
    create: null,
  });
});

describe('SpecialDaysList: the special day open in its window has its own address', () => {
  itOpensItsRecordAtItsAddress({
    mount: async (options: MountOptions) => {
      const m = await mountSchedule(SpecialDaysList, { path: '/schedule/special-days', session: MANAGER, ...options });
      await m.live();
      await m.result('schedule.special_day.list', page(SPECIAL));
      return m;
    },
    rows: SPECIAL,
    elsewhere: specialDay('sd9', { date: '2027-01-06', name: 'Epiphany' }),
    detail: '/api/schedule/special_days/detail',
    link: (id) => `/schedule/special-days?open=${id}&modal=record`,
    window: SpecialDayFormModal,
    prop: 'specialDay',
    reader: EMPLOYEE,
  });
});

describe('OverridesList: the temporary change open in its window has its own address', () => {
  itOpensItsRecordAtItsAddress({
    mount: async (options: MountOptions) => {
      const m = await mountSchedule(OverridesList, { path: '/schedule/special-days?view=overrides', session: MANAGER, ...options });
      await m.live();
      await m.result('schedule.override.list', page(OVERRIDES));
      return m;
    },
    rows: OVERRIDES,
    elsewhere: override('o9', { start_date: '2027-02-01', end_date: '2027-02-03', reason: 'Painting' }),
    detail: '/api/schedule/overrides/detail',
    link: (id) => `/schedule/special-days?view=overrides&overrides.open=${id}&overrides.modal=record`,
    window: OverrideFormModal,
    prop: 'override',
    reader: EMPLOYEE,
  });
});
