// «All» or «My time off» (STAFF-F08, F17) is in the address: a reload, Back or a link opens Time Off on the list it was
// left on. Without one, each person's own start: «My time off» for whoever reads only their own reasons.
import { expect, it } from 'vitest';

import { EMPLOYEE, flush, type MountOptions, mountStaff } from '../__tests__/mount-staff';
import TimeOffPage from './TimeOffPage.vue';

const MINE = { member: { id: 'm2', full_name: 'Bea Ruiz' } };

async function setup(path = '/staff/time-off', options: MountOptions = {}, mine: { member: typeof MINE.member | null } = MINE) {
  const m = await mountStaff(TimeOffPage, { path, ...options });
  await m.live();
  await m.result('staff.member.mine', mine);
  await flush();
  async function whose(value: string) {
    m.find('staff-time-off-whose').element.dispatchEvent(new CustomEvent('ionChange', { detail: { value } }));
    await flush();
  }
  const shown = () => (m.find('staff-time-off-whose').element as HTMLElement & { value?: string }).value;
  return { ...m, whose, shown, query: () => m.router.currentRoute.value.query };
}

it('the list picked goes to the address, and each person’s own start leaves it clean', async () => {
  const s = await setup();
  await s.whose('mine');
  expect(s.query()).toEqual({ view: 'mine' });
  await s.whose('all');
  expect(s.query()).toEqual({});
  const e = await setup('/staff/time-off', { session: EMPLOYEE });
  await e.whose('all');
  expect(e.query()).toEqual({ view: 'all' });
  await e.whose('mine');
  expect(e.query()).toEqual({});
});

it('a reload or a link opens Time Off on the list it names', async () => {
  const s = await setup('/staff/time-off?view=mine');
  expect(s.shown()).toBe('mine');
  await s.reopen();
  expect(s.params('staff.time_off.mine')).toEqual([{ limit: 50, offset: 0 }]);
  const e = await setup('/staff/time-off?view=all', { session: EMPLOYEE });
  expect(e.shown()).toBe('all');
});

it('a link to «My time off» opens «All» for whoever has no record of their own', async () => {
  const s = await setup('/staff/time-off?view=mine', {}, { member: null });
  // Only «All» searches: «My time off» has no search.
  expect(s.wrapper.findComponent({ name: 'DataTable' }).props('searchable')).toBe(true);
  expect(s.query()).toEqual({ view: 'mine' });
});
