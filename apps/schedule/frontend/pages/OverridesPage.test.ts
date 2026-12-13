// Schedules → Temporary changes (WORKBOOK «Pantallas · Cambios temporales»): the temporary changes' table alone,
// filling the page, under «Schedules» with the four tabs.
import { AppPage } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { listFillProblems } from '../../../../frontend/testing/list-fill';
import { mountSchedule } from '../__tests__/mount-schedule';
import OverridesList from '../components/OverridesList.vue';
import SpecialDaysList from '../components/SpecialDaysList.vue';
import OverridesPage from './OverridesPage.vue';

async function setup() {
  const m = await mountSchedule(OverridesPage, { path: '/schedule/overrides' });
  await m.live();
  return m;
}

describe('OverridesPage', () => {
  it('holds only the temporary changes, under «Schedules» with its four tabs', async () => {
    const m = await setup();
    const page = m.wrapper.findComponent(AppPage);
    expect(page.props('title')).toBe('Schedules');
    expect((page.props('tabs') as Array<{ id: string; label: string; to: string }>).map((t) => [t.id, t.label, t.to])).toEqual([
      ['hours', 'Hours', '/schedule/hours'],
      ['special-days', 'Special days', '/schedule/special-days'],
      ['overrides', 'Temporary changes', '/schedule/overrides'],
      ['settings', 'Settings', '/schedule/settings'],
    ]);
    expect(m.wrapper.findComponent(OverridesList).exists()).toBe(true);
    expect(m.wrapper.findComponent(SpecialDaysList).exists()).toBe(false);
    expect(m.params('schedule.override.list')).toHaveLength(1);
    expect(m.params('schedule.special_day.list')).toHaveLength(0);
  });

  it('fills the page: AppPage `fill` and its DataTable `fill`, only stacks between them', async () => {
    const m = await setup();
    expect(listFillProblems(m.wrapper)).toEqual([]);
  });
});
