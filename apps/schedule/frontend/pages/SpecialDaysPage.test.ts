// Schedules → Special days (WORKBOOK «Pantallas · Días especiales»): the special days' table alone, filling the page,
// under «Schedules» with the four tabs; the temporary changes have their own tab.
import { AppPage } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { listFillProblems } from '../../../../frontend/testing/list-fill';
import { mountSchedule } from '../__tests__/mount-schedule';
import OverridesList from '../components/OverridesList.vue';
import SpecialDaysList from '../components/SpecialDaysList.vue';
import SpecialDaysPage from './SpecialDaysPage.vue';

async function setup() {
  const m = await mountSchedule(SpecialDaysPage, { path: '/schedule/special-days' });
  await m.live();
  return m;
}

describe('SpecialDaysPage', () => {
  it('holds only the special days, under «Schedules» with its four tabs', async () => {
    const m = await setup();
    const page = m.wrapper.findComponent(AppPage);
    expect(page.props('title')).toBe('Schedules');
    expect((page.props('tabs') as Array<{ id: string }>).map((t) => t.id)).toEqual(['hours', 'special-days', 'overrides', 'settings']);
    expect(m.wrapper.findComponent(SpecialDaysList).exists()).toBe(true);
    expect(m.wrapper.findComponent(OverridesList).exists()).toBe(false);
    expect(m.params('schedule.special_day.list')).toHaveLength(1);
    expect(m.params('schedule.override.list')).toHaveLength(0);
  });

  it('fills the page: AppPage `fill` and its DataTable `fill`, only stacks between them', async () => {
    const m = await setup();
    expect(listFillProblems(m.wrapper)).toEqual([]);
  });
});
