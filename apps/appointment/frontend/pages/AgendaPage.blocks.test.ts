// APPOINTMENT-F16 on the agenda: whoever may block time («Manage blocks») has «Block time» in the grid's bar, chooses
// at a free slot between «New appointment» and «Block this slot», and opens a painted block to change or remove it.
// Whoever may not, books at a slot as before and sees the blocks only painted.
import { InlineFeedback } from '@erplora/ui/components';
import { toast, toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { BOOKED } from '../__tests__/appointment-form';
import AgendaToolbar from '../components/AgendaToolbar.vue';
import AppointmentFormModal from '../components/AppointmentFormModal.vue';
import BlockedTimeModal from '../components/BlockedTimeModal.vue';
import CancelDialog from '../components/CancelDialog.vue';
import DayGrid from '../components/DayGrid.vue';
import SlotMenu from '../components/SlotMenu.vue';
import { EMPLOYEE, mountAppointment, OWNER, settle } from '../__tests__/mount-appointment';
import type { LanesOut } from '../operations/agenda';
import type { BlockedTimeOut } from '../operations/blocked_times';
import type { SettingsOut } from '../operations/settings';
import AgendaPage from './AgendaPage.vue';

const SETTINGS = { calendar_start_hour: 9, calendar_end_hour: 19, slot_interval: 15, timezone: 'Europe/Madrid' } as SettingsOut;
const LANES: LanesOut = {
  rows: [{ staff_id: 's1', name: 'Ana López', color: '', takes_bookings: true }],
  unassigned: 0,
  own_staff_id: 's1',
  sees_everyone: true,
  timezone: 'Europe/Madrid',
};
const BLOCK: BlockedTimeOut = {
  id: 'b1',
  title: 'Lunch',
  block_type: 'lunch',
  start: '2026-10-19T14:00:00+02:00',
  end: '2026-10-19T15:00:00+02:00',
  all_day: false,
  staff_id: 's1',
  staff_name: 'Ana López',
  reason: '',
  series_id: null,
  repeat: null,
};
/** Blocks time without booking: an agenda manager who does not take appointments. */
const BLOCKER = { ...OWNER, permissions: OWNER.permissions.filter((p) => !p.startsWith('appointment.add_')) };
const SLOT = { staffId: 's1', staffName: 'Ana López', time: '10:00' };

async function onTheGrid(session = OWNER) {
  const m = await mountAppointment(AgendaPage, { session, path: '/appointment/agenda?date=2026-10-19' });
  await m.live();
  await m.result('appointment.settings.get', SETTINGS);
  m.wrapper.findComponent(AgendaToolbar).vm.$emit('update:view', 'staff');
  await m.reopen();
  await m.result('appointment.agenda.lanes', LANES);
  await settle();
  const grid = () => m.wrapper.getComponent(DayGrid);
  const blockDialog = () => m.wrapper.getComponent(BlockedTimeModal);
  const menu = () => m.wrapper.getComponent(SlotMenu);
  return { ...m, grid, blockDialog, menu };
}

describe('AgendaPage: blocking time', () => {
  it('«Block time» in the grid’s bar opens the dialog on the day shown', async () => {
    const s = await onTheGrid();
    expect(s.grid().props('canBlock')).toBe(true);
    expect(s.find('appointment-agenda-block').text()).toBe('Block time');
    await s.find('appointment-agenda-block').trigger('click');
    expect(s.blockDialog().props()).toMatchObject({ open: true, block: null, preset: { day: '2026-10-19' } });
  });

  it('a free slot offers both, at the tap: «Block this slot» blocks that time for that professional', async () => {
    const s = await onTheGrid();
    const tap = new MouseEvent('click');
    s.grid().vm.$emit('slot', SLOT, tap);
    await settle();
    expect(s.menu().props('tap')).toBe(tap);
    expect(s.menu().props('label')).toBe('10:00 AM with Ana López');
    s.menu().vm.$emit('choose', 'block');
    await settle();
    expect(s.menu().props('tap')).toBeNull();
    expect(s.blockDialog().props()).toMatchObject({
      open: true,
      block: null,
      preset: { day: '2026-10-19', time: '10:00', staffId: 's1', staffName: 'Ana López' },
    });
    expect(s.wrapper.getComponent(AppointmentFormModal).props('open')).toBe(false);
  });

  it('«New appointment» books there, and closing the choice does nothing', async () => {
    const s = await onTheGrid();
    s.grid().vm.$emit('slot', SLOT, new MouseEvent('click'));
    await settle();
    s.menu().vm.$emit('close');
    await settle();
    expect([s.menu().props('tap'), s.blockDialog().props('open')]).toEqual([null, false]);
    s.grid().vm.$emit('slot', SLOT, new MouseEvent('click'));
    await settle();
    s.menu().vm.$emit('choose', 'book');
    await settle();
    expect(s.wrapper.getComponent(AppointmentFormModal).props()).toMatchObject({
      open: true,
      preset: { day: '2026-10-19', time: '10:00', staffId: 's1' },
    });
  });

  it('who blocks without booking goes straight to blocking the slot', async () => {
    const s = await onTheGrid(BLOCKER);
    expect(s.grid().props()).toMatchObject({ canBook: false, canBlock: true });
    s.grid().vm.$emit('slot', SLOT, new MouseEvent('click'));
    await settle();
    expect(s.menu().props('tap')).toBeNull();
    expect(s.blockDialog().props()).toMatchObject({ open: true, preset: { time: '10:00', staffId: 's1' } });
  });

  it('a painted block opens to change or remove it, and what it did is said in a toast, not over the agenda', async () => {
    const s = await onTheGrid();
    s.grid().vm.$emit('block', BLOCK);
    await settle();
    expect(s.blockDialog().props()).toMatchObject({ open: true, block: BLOCK });
    s.blockDialog().vm.$emit('outcome', 'Block removed.');
    await settle();
    expect(toastSuccess).toHaveBeenLastCalledWith('Block removed.', { id: 'appointment-agenda-outcome' });
    expect(s.wrapper.find('[data-testid="appointment-agenda-notice"]').exists()).toBe(false);
  });

  it('a refusal is told in red over the agenda until something else is done: blocking time or editing a series', async () => {
    const s = await onTheGrid();
    const notice = () => s.wrapper.findAllComponents(InlineFeedback).find((b) => b.attributes('data-testid') === 'appointment-agenda-notice');
    const refuse = async () => {
      s.answer(409, { error: { code: 'appointment.cannot_reschedule', message: 'It can no longer move.' } });
      s.grid().vm.$emit('move', { row: { id: 'a1', start: '2026-10-19T10:00:00+02:00' }, staffId: 's1', time: '11:00' });
      await settle();
      expect([notice()?.props('tone'), notice()?.text()]).toEqual(['danger', expect.stringContaining('It can no longer move.')]);
    };
    await refuse();
    s.blockDialog().vm.$emit('outcome', 'Time blocked.');
    await settle();
    expect(notice()).toBeUndefined();
    await refuse();
    s.wrapper.getComponent(AppointmentFormModal).vm.$emit('outcome', { summary: '3 appointments moved', skipped: [], more: '' });
    await settle();
    expect(notice()).toBeUndefined();
  });

  it('says the appointment just booked, with its day: the agenda may show another one', async () => {
    const s = await onTheGrid();
    s.wrapper.getComponent(AppointmentFormModal).vm.$emit('saved', { ...BOOKED, number: 'APT-20261019-0001', start: '2026-10-19T10:00:00+02:00' });
    await settle();
    expect(toastSuccess).toHaveBeenLastCalledWith('Appointment APT-20261019-0001 booked: Monday, October 19, 10:00 AM.', { id: 'appointment-agenda-outcome' });
  });

  it('says an appointment just cancelled is cancelled: on a phone its row does not show it', async () => {
    const s = await onTheGrid();
    s.wrapper.getComponent(CancelDialog).vm.$emit('cancelled', { ...BOOKED, customer_name: 'Lucía Pérez', status: 'cancelled' });
    await settle();
    expect(toastSuccess).toHaveBeenLastCalledWith("Lucía Pérez's appointment: Cancelled.", { id: 'appointment-agenda-outcome' });
  });

  it('a series edited from the agenda with a date left out says it in a toast that stays', async () => {
    const s = await onTheGrid();
    s.wrapper.getComponent(AppointmentFormModal).vm.$emit('outcome', {
      summary: '3 appointments moved · 1 could not be moved and keeps its time:',
      skipped: ['Saturday, September 26, 2026: Blocked.'],
      more: '',
    });
    await settle();
    expect(toast).toHaveBeenLastCalledWith({
      id: 'appointment-series-outcome',
      message: '3 appointments moved · 1 could not be moved and keeps its time: Saturday, September 26, 2026: Blocked.',
      tone: 'warning',
      duration: 0,
    });
    expect(s.wrapper.find('[data-testid="appointment-agenda-notice"]').exists()).toBe(false);
  });

  it('who may not block books at a slot as before and has no «Block time»', async () => {
    const s = await onTheGrid(EMPLOYEE);
    expect(s.grid().props('canBlock')).toBe(false);
    expect(s.find('appointment-agenda-block').exists()).toBe(false);
    s.grid().vm.$emit('slot', SLOT, new MouseEvent('click'));
    await settle();
    expect(s.menu().props('tap')).toBeNull();
    expect(s.wrapper.getComponent(AppointmentFormModal).props('open')).toBe(true);
  });

  it('speaks Spanish', async () => {
    const s = await onTheGrid();
    await s.setLocale('es');
    expect(s.find('appointment-agenda-block').text()).toBe('Bloquear tiempo');
  });
});
