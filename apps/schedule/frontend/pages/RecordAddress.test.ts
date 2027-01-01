// Schedules → Hours and Special days (SCHEDULE-F02, F04, F06): a day of the week, a special day and a temporary change
// open in their window over the list with an address of their own (`open=<id>&modal=record`, kept by the table; a day
// of the week by its number, 0 for Monday, and the temporary changes, the second view of their screen, with their
// prefix, `overrides.open`). A reload or a link opens them again, read by their id when the list does not show them.
// Only who may change the schedule opens one, as a tap on its row. The window carries «Copy link» and fills a phone's
// screen; «New» is the usual sheet, empty and without an address, and a day of the week is edited, never added.
import { DataTable } from '@erplora/ui/components';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { unsavedChangesIn } from '../../../../base/frontend/lib/system-back';
import { MANAGER, EMPLOYEE, ionChecked, ionValue, type MountOptions, mountSchedule, page, settle } from '../__tests__/mount-schedule';
import { override, specialDay, weekDay } from '../__tests__/rows';
import DayHoursModal from '../components/DayHoursModal.vue';
import OverrideFormModal from '../components/OverrideFormModal.vue';
import OverridesList from '../components/OverridesList.vue';
import SpecialDayFormModal from '../components/SpecialDayFormModal.vue';
import SpecialDaysList from '../components/SpecialDaysList.vue';
import type { WeekDayOut, WeekOut } from '../../../../frontend/generated/operation-types/schedule';
import HoursPage from './HoursPage.vue';
import { itOpensItsRecordAtItsAddress } from '../../../../frontend/testing/record-window';

afterEach(() => {
  document.body.innerHTML = '';
});

const WEEK: WeekOut = { week_starts_on: 1, confirmed: true, timezone: 'Europe/Madrid', days: ([0, 1, 2, 3, 4, 5, 6] as const).map((d) => weekDay(d)) };
/** A day of the week as its window has it: named by its weekday. */
const named = (weekday: WeekDayOut['weekday']) => ({ ...weekDay(weekday), id: String(weekday) });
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

describe('HoursPage: another day in «Day» takes the window’s address with it (hub#3911)', () => {
  /** Monday opened from its row, with `week` on the table. */
  async function onMonday(week: WeekOut = WEEK) {
    const m = await mountSchedule(HoursPage, { path: '/schedule/hours', session: MANAGER });
    await m.live();
    await m.result('schedule.week.get', week);
    m.wrapper.findComponent(DataTable as unknown as Component).vm.$emit('rowClick', named(0));
    await settle();
    const window = () => m.wrapper.findComponent(DayHoursModal);
    const field = (name: string) => m.inDoc(`schedule-day-form-${name}`) as HTMLElement & { checked?: boolean };
    const choose = (weekday: number) => ionValue(field('weekday'), weekday);
    const holdsChanges = () => unsavedChangesIn(m.inDoc('schedule-day-form')!) !== undefined;
    return { ...m, window, field, choose, holdsChanges };
  }

  it('the address names the day chosen, in the entry the window opened with: Back closes it onto the list', async () => {
    const s = await onMonday();
    expect(s.router.currentRoute.value.query).toEqual({ open: '0', modal: 'record' });
    const push = vi.spyOn(s.router, 'push');
    await s.choose(4);
    expect(s.router.currentRoute.value.query).toEqual({ open: '4', modal: 'record' });
    expect(push).not.toHaveBeenCalled();
    expect([s.window().props('open'), (s.window().props('day') as { weekday: number }).weekday]).toEqual([true, 4]);
    expect(s.inDoc('schedule-day-form')?.getAttribute('aria-label')).toBe('Edit hours — Friday');
    s.router.back();
    await settle();
    expect(s.router.currentRoute.value.query).toEqual({});
    expect(s.window().props('open')).toBe(false);
  });

  it('what is in the window goes with it to the day chosen, which saves it', async () => {
    const s = await onMonday();
    await ionChecked(s.field('closed'), true);
    await s.choose(4);
    expect(s.field('closed').checked).toBe(true);
    s.answer(200, WEEK);
    s.field('submit').click();
    await settle();
    expect(s.sent().find((call) => call.path === '/api/schedule/week/set_day')?.body).toEqual({ weekday: 4, is_closed: true, intervals: [] });
  });

  it('closing asks nothing when the day chosen already has the hours in the window', async () => {
    const s = await onMonday();
    await s.choose(4);
    expect(s.holdsChanges()).toBe(false);
  });

  it('closing asks when saving would change the hours of the day chosen', async () => {
    const s = await onMonday({ ...WEEK, days: WEEK.days.map((d) => (d.weekday === 5 ? weekDay(5, { is_closed: true, intervals: [] }) : d)) });
    await s.choose(5);
    expect(s.holdsChanges()).toBe(true);
  });
});
