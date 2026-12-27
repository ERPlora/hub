// The agenda page on «By professional», as the tests of what it paints and of blocking time open it: a calendar from
// 9:00 to 19:00 in 15-minute slots and one bookable professional, Ana López, who is also the one signed in.
import type { SessionMe } from '@erplora/ui/shell';

import AgendaToolbar from '../components/AgendaToolbar.vue';
import BlockedTimeModal from '../components/BlockedTimeModal.vue';
import DayGrid from '../components/DayGrid.vue';
import SlotMenu from '../components/SlotMenu.vue';
import type { LanesOut } from '../operations/agenda';
import type { SettingsOut } from '../operations/settings';
import AgendaPage from '../pages/AgendaPage.vue';
import { mountAppointment, OWNER, settle } from './mount-appointment';

export const GRID_SETTINGS = { calendar_start_hour: 9, calendar_end_hour: 19, slot_interval: 15, timezone: 'Europe/Madrid' } as SettingsOut;
export const GRID_LANES: LanesOut = {
  rows: [{ staff_id: 's1', name: 'Ana López', color: '', takes_bookings: true }],
  unassigned: 0,
  own_staff_id: 's1',
  sees_everyone: true,
  timezone: 'Europe/Madrid',
};

/** The agenda at `path` on «By professional», with its settings and its rows answered. */
export async function onTheGrid(session: SessionMe = OWNER, path = '/appointment/agenda?date=2026-10-19') {
  const m = await mountAppointment(AgendaPage, { session, path });
  await m.live();
  await m.result('appointment.settings.get', GRID_SETTINGS);
  m.wrapper.findComponent(AgendaToolbar).vm.$emit('update:view', 'staff');
  await m.reopen();
  await m.result('appointment.agenda.lanes', GRID_LANES);
  await settle();
  const toolbar = () => m.wrapper.getComponent(AgendaToolbar);
  const grid = () => m.wrapper.getComponent(DayGrid);
  const blockDialog = () => m.wrapper.getComponent(BlockedTimeModal);
  const menu = () => m.wrapper.getComponent(SlotMenu);
  return { ...m, toolbar, grid, blockDialog, menu };
}
