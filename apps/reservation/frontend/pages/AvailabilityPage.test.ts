// Reservations → Availability (WORKBOOK «Pantallas · Disponibilidad»; RESERVATION-F01, F02, F05): three views of one
// page, «Occupancy», «Time slots» and «Blocked dates», one table each filling the page; the view lives in the address
// (`?view=slots`) and the day picked in Occupancy is the one the slot and blocked-date forms start on.
import { DataTable, ViewTabs } from '@erplora/ui/components';
import { AppPage } from '@erplora/ui/shell';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { pick } from '../../../../base/frontend/__tests__/date-time-fields';
import { listFillProblems } from '../../../../frontend/testing/list-fill';
import { flush, ionValue, type MountOptions, mountReservation } from '../__tests__/mount-reservation';
import BlockedDateFormModal from '../components/BlockedDateFormModal.vue';
import SlotFormModal from '../components/SlotFormModal.vue';
import AvailabilityPage from './AvailabilityPage.vue';

const LISTS = ['reservation.availability.day', 'reservation.time_slot.list', 'reservation.blocked_date.list'] as const;

async function setup(path = '/reservation/availability', options: MountOptions = {}) {
  const m = await mountReservation(AvailabilityPage, { path, ...options });
  await m.live();
  const views = () => m.wrapper.findComponent(ViewTabs as unknown as Component);
  const tables = () => m.wrapper.findAllComponents(DataTable as unknown as Component).map((table) => table.props() as Record<string, unknown>);
  const followed = () => LISTS.map((op) => m.params(op).length);
  const choose = async (view: string) => {
    await ionValue(m.inDoc('reservation-availability-views'), view);
    await flush();
  };
  return { ...m, views, tables, followed, choose };
}

describe('AvailabilityPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(new Date('2026-10-15T10:00:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('opens on today’s occupancy, under «Reservations» with its four tabs and the three views above its one table', async () => {
    const s = await setup();
    const page = s.wrapper.findComponent(AppPage);
    expect(page.props('title')).toBe('Reservations');
    expect((page.props('tabs') as Array<{ id: string }>).map((tab) => tab.id)).toEqual(['reservations', 'waitlist', 'availability', 'settings']);
    expect(s.views().props()).toMatchObject({
      views: [
        { id: 'occupancy', label: 'Occupancy' },
        { id: 'slots', label: 'Time slots' },
        { id: 'blocked', label: 'Blocked dates' },
      ],
      label: 'Availability lists',
      testid: 'reservation-availability-views',
      modelValue: 'occupancy',
    });
    expect(s.tables().map((table) => [table.testid, table.routeQuery])).toEqual([['reservation-availability-occupancy', true]]);
    expect(s.followed()).toEqual([1, 0, 0]);
    expect(s.params('reservation.availability.day')).toEqual([{ date: '2026-10-15' }]);
  });

  it('left open past midnight, moves on to the new day while nobody chose another', async () => {
    const s = await setup();
    vi.setSystemTime(new Date('2026-10-15T21:59:30Z'));
    vi.advanceTimersByTime(60_000);
    await flush();
    expect(s.params('reservation.availability.day').at(-1)).toEqual({ date: '2026-10-16' });
  });

  it('switches to the time slots, saying so in the address and leaving the occupancy’s state behind', async () => {
    const s = await setup('/reservation/availability?page=2');
    await s.choose('slots');
    expect(s.router.currentRoute.value.query).toEqual({ view: 'slots' });
    expect(s.tables().map((table) => [table.testid, table.routeQuery])).toEqual([['reservation-availability-slots', 'slots']]);
    expect(s.params('reservation.time_slot.list')).toHaveLength(1);
  });

  it('opens on the blocked dates from their address, whose table keeps its state under its own prefix', async () => {
    const s = await setup('/reservation/availability?view=blocked&blocked.page=2');
    expect(s.views().props()).toMatchObject({ modelValue: 'blocked' });
    expect(s.tables().map((table) => [table.testid, table.routeQuery])).toEqual([['reservation-availability-blocked', 'blocked']]);
    expect(s.followed()).toEqual([0, 0, 1]);
  });

  it('back on the occupancy leaves the address clean', async () => {
    const s = await setup('/reservation/availability?view=slots&slots.page=2');
    await s.choose('occupancy');
    expect(s.router.currentRoute.value.query).toEqual({});
    expect(s.tables().map((table) => table.testid)).toEqual(['reservation-availability-occupancy']);
    expect(s.params('reservation.availability.day')).toHaveLength(1);
  });

  it('the day picked in Occupancy is the one a new slot and a new blocked date start on', async () => {
    const s = await setup();
    await pick(s.find('reservation-availability-date').element as HTMLElement, '2026-10-17');
    await s.choose('slots');
    s.wrapper.findComponent(DataTable as unknown as Component).vm.$emit('add');
    await flush();
    expect(s.wrapper.findComponent(SlotFormModal).props()).toMatchObject({ open: true, weekday: 5 });
    await s.choose('blocked');
    s.wrapper.findComponent(DataTable as unknown as Component).vm.$emit('add');
    await flush();
    expect(s.wrapper.findComponent(BlockedDateFormModal).props()).toMatchObject({ open: true, day: '2026-10-17' });
  });

  it.each(['', '?view=slots', '?view=blocked'])('fills the page in each view (%s): AppPage `fill` and its DataTable `fill`', async (query) => {
    const s = await setup(`/reservation/availability${query}`);
    expect(listFillProblems(s.wrapper)).toEqual([]);
  });

  it('speaks Spanish', async () => {
    const s = await setup('/reservation/availability', { locale: 'es' });
    expect(s.views().props()).toMatchObject({
      views: [
        { id: 'occupancy', label: 'Ocupación' },
        { id: 'slots', label: 'Franjas' },
        { id: 'blocked', label: 'Fechas bloqueadas' },
      ],
      label: 'Listas de disponibilidad',
    });
  });
});
