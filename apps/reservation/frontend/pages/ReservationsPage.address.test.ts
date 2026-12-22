// The day of the book (RESERVATION-F05, F08) is in the address beside the table's search and filters: a reload, Back
// or a link opens the reservations of the day that was on screen.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { dayOut, reservationRow, settingsOut } from '../__tests__/rows';
import { flush, mountReservation, page } from '../__tests__/mount-reservation';
import DayBar from '../components/DayBar.vue';
import ReservationsPage from './ReservationsPage.vue';

const OP = 'reservation.reservation.list';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-10-15T10:00:00Z'));
});
afterEach(() => vi.useRealTimers());

async function setup(path = '/reservation/reservations') {
  const m = await mountReservation(ReservationsPage, { path });
  await m.live();
  await m.result('reservation.settings.get', settingsOut());
  await m.result('reservation.availability.day', dayOut());
  const bar = () => m.wrapper.findComponent(DayBar);
  async function moveTo(day: string) {
    bar().vm.$emit('update:day', day);
    await flush();
  }
  return { ...m, bar, moveTo, query: () => m.router.currentRoute.value.query };
}

it('the day goes to the address, and today leaves it clean', async () => {
  const s = await setup();
  await s.moveTo('2026-10-16');
  expect(s.query()).toEqual({ date: '2026-10-16' });
  await s.moveTo('2026-10-15');
  expect(s.query()).toEqual({});
});

it('a reload or a link opens the book on its day, with its figures', async () => {
  const s = await setup('/reservation/reservations?date=2026-10-20');
  expect(s.bar().props('day')).toBe('2026-10-20');
  expect(s.params(OP)).toEqual([{ date_from: '2026-10-20', date_to: '2026-10-20', sort: 'starts_at', limit: 50, offset: 0 }]);
  expect(s.params('reservation.availability.day')).toEqual([{ date: '2026-10-20' }]);
});

it('another day starts from the first page, and the day stays in the address', async () => {
  const s = await setup('/reservation/reservations?page=2');
  await s.result(OP, page([reservationRow()], 120), { offset: 50 });
  await s.moveTo('2026-10-16');
  expect(s.query()).toEqual({ date: '2026-10-16' });
  expect(s.params(OP).at(-1)).toMatchObject({ date_from: '2026-10-16', offset: 0 });
});
