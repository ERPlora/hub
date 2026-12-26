// A drag or a stretch of the agenda (APPOINTMENT-F04, F14): a date of a series asks first «This appointment only» or
// «This and all following», as the panel does; one of no series does not. Whatever is refused is told on the page.
import { toast, toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { mountComposable } from '../__tests__/mount-appointment';
import { appointmentRow } from '../__tests__/rows';
import type { Move } from '../lib/booking';
import { type AgendaActions, useAgendaActions } from './useAgendaActions';

const FRIDAY = '2026-10-23';
const SINGLE = appointmentRow({ id: 'a1', start: `${FRIDAY}T10:45:00+02:00`, duration_minutes: 30, staff_id: 's1' });
const DATE = { ...SINGLE, recurring_id: 'r1', occurrence_date: FRIDAY };
const EDITED = { recurring: { staff_name: 'Bea Ruiz' }, moved: 2, cancelled: 0, locked: 0, charged: 0, open_check: 0, started: 0, skipped: [], booked: 0, not_booked: [], next_from: null };

async function setup() {
  let actions!: AgendaActions;
  const s = await mountComposable(() => {
    actions = useAgendaActions({ onEdit: () => undefined });
  });
  return { ...s, actions, bodies: () => s.sent().map((call) => call.body) };
}

/** What each view hands over: the day grid the time and the column, the week board the day, the grip the length. */
const MOVES: Array<[string, Move, Record<string, unknown>, Record<string, unknown>]> = [
  ['to another time', { start: `${FRIDAY}T12:00`, staffId: 's1' }, { start: `${FRIDAY}T12:00`, staff_id: 's1' }, { time: '12:00' }],
  ['to another professional', { start: `${FRIDAY}T10:45`, staffId: 's2' }, { start: `${FRIDAY}T10:45`, staff_id: 's2' }, { staff_id: 's2' }],
  ['to another day', { start: '2026-10-22T10:45', staffId: 's1' }, { start: '2026-10-22T10:45', staff_id: 's1' }, { moves_to: '2026-10-22', time: '10:45' }],
  ['to another length', { durationMinutes: 60 }, { duration_minutes: 60 }, { duration_minutes: 60 }],
];

describe('useAgendaMove: a date of a series', () => {
  it.each(MOVES)('%s: asks before sending anything, and «one» moves it alone', async (_, move, sent) => {
    const s = await setup();
    await s.actions.move(DATE, move);
    expect([s.actions.scopeOpen.value, s.bodies()]).toEqual([true, []]);
    s.answer(200, DATE);
    await s.actions.chooseScope('one');
    expect(s.bodies()).toEqual([{ id: 'a1', ...sent, confirm_overlap: false }]);
    expect(s.actions.scopeOpen.value).toBe(false);
    expect(toastSuccess).toHaveBeenCalledTimes(1);
  });

  it.each(MOVES)('%s: «following» edits the series from its date', async (_, move, _sent, change) => {
    const s = await setup();
    await s.actions.move(DATE, move);
    s.answer(200, EDITED);
    await s.actions.chooseScope('following');
    expect(s.sent().map((call) => [call.path, call.body])).toEqual([['/api/appointment/recurring/update', { id: 'r1', from_date: FRIDAY, ...change }]]);
    expect(toast).toHaveBeenCalledTimes(1);
  });

  it('closing the question sends nothing, nor does an answer after it', async () => {
    const s = await setup();
    await s.actions.move(DATE, { start: `${FRIDAY}T12:00`, staffId: 's1' });
    s.actions.scopeOpen.value = false;
    await s.actions.chooseScope('following');
    expect([s.actions.scopeOpen.value, s.bodies()]).toEqual([false, []]);
  });

  it.each(['one', 'following'] as const)('«%s» pressed twice is sent once', async (scope) => {
    const s = await setup();
    await s.actions.move(DATE, { durationMinutes: 60 });
    s.answer(200, scope === 'one' ? DATE : EDITED);
    await Promise.all([s.actions.chooseScope(scope), s.actions.chooseScope(scope)]);
    expect(s.bodies()).toHaveLength(1);
  });

  it.each(['one', 'following'] as const)('a refusal of «%s» is told on the page', async (scope) => {
    const s = await setup();
    await s.actions.move(DATE, { start: '2026-10-22T10:45', staffId: 's1' });
    s.answer(409, { error: { code: 'appointment.overlap', message: 'That time is taken.' } });
    await s.actions.chooseScope(scope);
    expect(s.actions.notice.value).toBe('That time is taken.');
    expect([toast, toastSuccess].map((said) => (said as ReturnType<typeof import('vitest').vi.fn>).mock.calls.length)).toEqual([0, 0]);
  });

  it('«one» on another appointment asks «Book anyway», and it is resent for that one alone', async () => {
    const s = await setup();
    await s.actions.move(DATE, { durationMinutes: 60 });
    s.answer(409, { error: { code: 'appointment.overlap_needs_confirmation', message: 'Overlaps APT-2.' } });
    await s.actions.chooseScope('one');
    expect(s.actions.overlap.value).toBe('Overlaps APT-2.');
    s.answer(200, DATE);
    await s.actions.confirmOverlap();
    expect(s.actions.scopeOpen.value).toBe(false);
    expect(s.bodies().at(-1)).toEqual({ id: 'a1', duration_minutes: 60, confirm_overlap: true });
  });
});

describe('useAgendaMove: an appointment of no series', () => {
  it.each(MOVES)('%s: moves at once, without asking', async (_, move, sent) => {
    const s = await setup();
    s.answer(200, SINGLE);
    await s.actions.move(SINGLE, move);
    expect([s.actions.scopeOpen.value, s.bodies()]).toEqual([false, [{ id: 'a1', ...sent, confirm_overlap: false }]]);
  });
});
