// What the agenda shows (its day, «Day» or «Week», and «List», «By professional» or «Repeating») is in the address, as
// its status already is: a reload, Back or a link opens it as it was left. A device's notice opens it on a day the same
// way (`?date=`, APPOINTMENT-F28).
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { flush, mountAppointment, OWNER } from '../__tests__/mount-appointment';
import AgendaToolbar from '../components/AgendaToolbar.vue';
import AgendaPage from './AgendaPage.vue';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(new Date('2026-10-06T08:30:00Z'));
});
afterEach(() => vi.useRealTimers());

async function setup(path = '/appointment/agenda') {
  const m = await mountAppointment(AgendaPage, { session: OWNER, path });
  await m.live();
  await m.result('appointment.settings.get', { own_staff_id: null, sees_everyone: true, timezone: 'Europe/Madrid' });
  await m.reopen();
  const toolbar = () => m.wrapper.findComponent(AgendaToolbar);
  async function pick(event: string, value: string) {
    toolbar().vm.$emit(event, value);
    await flush();
  }
  return { ...m, toolbar, pick, query: () => m.router.currentRoute.value.query };
}

it('the day, the week and the view go to the address; today, «Day» and «List» leave it clean', async () => {
  const s = await setup();
  const today = s.toolbar().props('today') as string;
  await s.pick('update:day', '2026-12-30');
  await s.pick('update:span', 'week');
  await s.pick('update:view', 'staff');
  expect(s.query()).toEqual({ date: '2026-12-30', span: 'week', view: 'staff' });
  await s.pick('update:view', 'list');
  await s.pick('update:span', 'day');
  await s.pick('update:day', today);
  expect(s.query()).toEqual({});
});

it('a reload or a link opens the agenda on them', async () => {
  const s = await setup('/appointment/agenda?date=2026-12-30&span=week&view=staff');
  expect(s.toolbar().props()).toMatchObject({ day: '2026-12-30', span: 'week', view: 'staff' });
});
