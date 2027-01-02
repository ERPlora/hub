// What the agenda's row actions do (WORKBOOK «Agenda»; APPOINTMENT-F03 to F11, F17): Confirm, Start,
// Complete and No-show at once; Cancel and Delete ask first; History opens the history; Edit opens the
// panel; Charge opens the check in the till and goes there. Dragging a block moves it, its grip changes
// its length; an overlap asks «Book anyway» first. What was done is said in a toast; a refusal is told on the
// page, never swallowed.
import { toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';

import type { AppointmentRow } from '../../../../frontend/generated/operation-types/appointment';
import { mountComposable, settle } from '../__tests__/mount-appointment';
import type { Move } from '../lib/booking';
import { type AgendaActions, useAgendaActions } from './useAgendaActions';

const ROW = { id: 'a1', number: 'APT-1', start: '2026-10-19T10:00:00+02:00', staff_id: 's1' } as AppointmentRow;

async function setup() {
  const onEdit = vi.fn();
  let actions!: AgendaActions;
  const m = await mountComposable(() => {
    actions = useAgendaActions({ onEdit });
  });
  return { ...m, actions: () => actions, onEdit };
}

const OVERLAP = { error: { code: 'appointment.overlap_needs_confirmation', message: 'Overlaps APT-2. Book it anyway?' } };

/** A move that overlaps asks «Book anyway» and resends confirmed; the bodies sent are the test's to check. */
async function moveThroughOverlap(s: Awaited<ReturnType<typeof setup>>, change: Move): Promise<void> {
  s.answer(409, OVERLAP);
  await s.actions().move(ROW, change);
  expect(s.actions().overlap.value).toBe('Overlaps APT-2. Book it anyway?');
  s.answer(200, ROW);
  await s.actions().confirmOverlap();
}

describe('useAgendaActions', () => {
  it('confirms, starts, completes and marks a no-show at once', async () => {
    const s = await setup();
    s.answer(200, ROW);
    for (const action of ['confirm', 'start', 'complete', 'no_show']) await s.actions().run(action, ROW);
    expect(s.sent().map((call) => [call.path, call.body])).toEqual([
      ['/api/appointment/appointments/confirm', { id: 'a1' }],
      ['/api/appointment/appointments/start', { id: 'a1' }],
      ['/api/appointment/appointments/complete', { id: 'a1' }],
      ['/api/appointment/appointments/mark_no_show', { id: 'a1' }],
    ]);
  });

  // hub#4087: on a phone the list folds «Status» away, so the row alone does not show what a tap did.
  it.each([
    ['confirm', 'confirmed', "Lucía Pérez's appointment: Confirmed."],
    ['start', 'in_progress', "Lucía Pérez's appointment: In progress."],
    ['complete', 'completed', "Lucía Pérez's appointment: Completed."],
    ['no_show', 'no_show', "Lucía Pérez's appointment: No-show."],
  ])('%s says whose appointment it was and the state the server left it in', async (action, status, said) => {
    const s = await setup();
    s.answer(200, { ...ROW, customer_name: 'Lucía Pérez', status });
    await s.actions().run(action, ROW);
    expect(toastSuccess).toHaveBeenLastCalledWith(said, { id: 'appointment-agenda-outcome' });
  });

  it('tells a refusal on the page, and says nothing was done', async () => {
    const s = await setup();
    s.answer(409, { error: { code: 'appointment.cannot_confirm', message: 'It is not pending any more.' } });
    await s.actions().run('confirm', ROW);
    expect(s.actions().notice.value).toBe('It is not pending any more.');
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('Cancel, Delete and History open their dialogs; Edit opens the panel', async () => {
    const s = await setup();
    await s.actions().run('cancel', ROW);
    expect([s.actions().cancelOpen.value, s.actions().target.value]).toEqual([true, ROW]);
    await s.actions().run('delete', ROW);
    expect(s.actions().deleteOpen.value).toBe(true);
    s.answer(200, { id: 'a1' });
    await s.actions().confirmDelete();
    expect(s.sent().at(-1)).toMatchObject({ path: '/api/appointment/appointments/delete', body: { id: 'a1' } });
    expect(s.actions().deleteOpen.value).toBe(false);
    await s.actions().run('history', ROW);
    expect(s.actions().historyOpen.value).toBe(true);
    await s.actions().run('edit', ROW);
    expect(s.onEdit).toHaveBeenCalledWith(ROW);
  });

  it('Charge opens the check in the till and the till shows it (its address names it)', async () => {
    const s = await setup();
    s.answer(200, { appointment_id: 'a1', order_id: 'o1', label: 'Lucía Pérez · APT-1' });
    await s.actions().run('charge', ROW);
    await settle();
    expect(s.sent().at(-1)).toMatchObject({ path: '/api/appointment/appointments/charge', body: { id: 'a1' } });
    expect(s.router.currentRoute.value.fullPath).toBe('/sale/pos?order=o1');
    expect(s.actions().notice.value).toBeNull();
  });

  it('«Go to the check» goes back to the check already open', async () => {
    const s = await setup();
    s.answer(200, { appointment_id: 'a1', order_id: 'o1', label: 'Lucía Pérez · APT-1' });
    await s.actions().run('charge', { ...ROW, order_id: 'o1' });
    await settle();
    expect(s.sent().at(-1)).toMatchObject({ path: '/api/appointment/appointments/charge', body: { id: 'a1' } });
    expect(s.router.currentRoute.value.fullPath).toBe('/sale/pos?order=o1');
  });

  it('a drag moves the appointment, asking first when it overlaps', async () => {
    const s = await setup();
    await moveThroughOverlap(s, { start: '2026-10-19T11:00', staffId: 's2' });
    expect(s.sent().map((call) => call.body)).toEqual([
      { id: 'a1', start: '2026-10-19T11:00', staff_id: 's2', confirm_overlap: false },
      { id: 'a1', start: '2026-10-19T11:00', staff_id: 's2', confirm_overlap: true },
    ]);
    expect([s.actions().overlap.value, s.actions().notice.value]).toEqual([null, null]);
    expect(toastSuccess).toHaveBeenLastCalledWith('Appointment moved.', { id: 'appointment-agenda-outcome' });
  });

  it('a stretch sends the length alone, and an overlap asks first and resends it', async () => {
    const s = await setup();
    await moveThroughOverlap(s, { durationMinutes: 60 });
    expect(s.sent().map((call) => call.body)).toStrictEqual([
      { id: 'a1', duration_minutes: 60, confirm_overlap: false },
      { id: 'a1', duration_minutes: 60, confirm_overlap: true },
    ]);
    expect([s.actions().overlap.value, s.actions().notice.value]).toEqual([null, null]);
    expect(toastSuccess).toHaveBeenLastCalledWith('Duration changed.', { id: 'appointment-agenda-outcome' });
  });

  it('a refusal of a stretch is told on the page', async () => {
    const s = await setup();
    s.answer(409, { error: { code: 'appointment.cannot_reschedule', message: 'It can no longer move.' } });
    await s.actions().move(ROW, { durationMinutes: 60 });
    expect(s.sent().at(-1)?.body).toStrictEqual({ id: 'a1', duration_minutes: 60, confirm_overlap: false });
    expect(s.actions().notice.value).toBe('It can no longer move.');
    expect(toastSuccess).not.toHaveBeenCalled();
  });
});
