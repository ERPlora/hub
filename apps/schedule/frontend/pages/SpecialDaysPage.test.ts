// Schedules → Special days (WORKBOOK «Pantallas · Días especiales»): two views of one page, «Special days» and
// «Overrides», one table each, filling the page; the view lives in the address (`?view=overrides`).
import { DataTable, ViewTabs } from '@erplora/ui/components';
import { AppPage } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { listFillProblems } from '../../../../frontend/testing/list-fill';
import { ionValue, mountSchedule, type MountOptions } from '../__tests__/mount-schedule';
import OverridesList from '../components/OverridesList.vue';
import SpecialDaysList from '../components/SpecialDaysList.vue';
import SpecialDaysPage from './SpecialDaysPage.vue';

async function setup(path = '/schedule/special-days', options: MountOptions = {}) {
  const m = await mountSchedule(SpecialDaysPage, { path, ...options });
  await m.live();
  const views = () => m.wrapper.findComponent(ViewTabs as unknown as Component);
  const lists = () => [m.wrapper.findComponent(SpecialDaysList).exists(), m.wrapper.findComponent(OverridesList).exists()];
  const choose = (view: string) => ionValue(m.inDoc('schedule-views'), view);
  return { ...m, views, lists, choose };
}

describe('SpecialDaysPage', () => {
  it('opens on the special days, under «Schedules» with its three tabs and the two views above the table', async () => {
    const s = await setup();
    const page = s.wrapper.findComponent(AppPage);
    expect(page.props('title')).toBe('Schedules');
    expect((page.props('tabs') as Array<{ id: string }>).map((t) => t.id)).toEqual(['hours', 'special-days', 'settings']);
    expect(s.views().props()).toMatchObject({
      views: [{ id: 'special-days', label: 'Special days' }, { id: 'overrides', label: 'Overrides' }],
      label: 'Special day lists',
      testid: 'schedule-views',
      modelValue: 'special-days',
    });
    expect(s.lists()).toEqual([true, false]);
    expect(s.params('schedule.special_day.list')).toHaveLength(1);
    expect(s.params('schedule.override.list')).toHaveLength(0);
  });

  it('switches to the overrides, saying so in the address and leaving the special days’ search behind', async () => {
    const s = await setup('/schedule/special-days?q=christmas&page=2');
    await s.choose('overrides');
    expect(s.router.currentRoute.value.query).toEqual({ view: 'overrides' });
    expect(s.lists()).toEqual([false, true]);
    expect(s.params('schedule.override.list')).toHaveLength(1);
  });

  it('opens on the overrides from their address, whose table keeps its state under its own prefix', async () => {
    const s = await setup('/schedule/special-days?view=overrides');
    expect(s.views().props()).toMatchObject({ modelValue: 'overrides' });
    expect(s.lists()).toEqual([false, true]);
    expect(s.wrapper.findComponent(DataTable as unknown as Component).props()).toMatchObject({ routeQuery: 'overrides' });
  });

  it('leaves the overrides’ search behind when going back to the special days', async () => {
    const s = await setup('/schedule/special-days?view=overrides&overrides.q=summer');
    await s.choose('special-days');
    expect(s.router.currentRoute.value.query).toEqual({});
    expect(s.lists()).toEqual([true, false]);
  });

  it.each(['/schedule/special-days', '/schedule/special-days?view=overrides'])(
    'fills the page in each view (%s): AppPage `fill` and its DataTable `fill`, only stacks between them',
    async (path) => {
      const s = await setup(path);
      expect(listFillProblems(s.wrapper)).toEqual([]);
    },
  );

  it('speaks Spanish', async () => {
    const s = await setup('/schedule/special-days', { locale: 'es' });
    expect(s.views().props()).toMatchObject({
      views: [{ id: 'special-days', label: 'Días especiales' }, { id: 'overrides', label: 'Cambios temporales' }],
      label: 'Listas de días especiales',
    });
  });
});
