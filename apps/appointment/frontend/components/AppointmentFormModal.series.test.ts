// APPOINTMENT-F14: the panel of an appointment of a series, taken to another day.
import { describe, expect, it } from 'vitest';

import { BOOKED, setup } from '../__tests__/appointment-form';
import { click, settle } from '../__tests__/mount-appointment';

describe('AppointmentFormModal: an appointment of a series', () => {
  it('«This and all following» to another day says which day it goes to; an answer pressed twice is sent once', async () => {
    const s = await setup({ appointment: { ...BOOKED, recurring_id: 'r1', occurrence_date: '2026-10-19' } });
    await s.pick('day', '2026-10-21');
    await click(s.submit());
    s.answer(200, { recurring: {}, moved: 1, cancelled: 0, locked: 0, charged: 0, open_check: 0, started: 0, skipped: [], booked: 0, not_booked: [], next_from: null });
    const following = s.inDoc('appointment-scope-following') as HTMLElement;
    following.click();
    following.click();
    await settle();
    expect(s.sent().filter((call) => call.method === 'POST').map((call) => call.body)).toEqual([
      { id: 'r1', from_date: '2026-10-19', moves_to: '2026-10-21', time: '10:00' },
    ]);
  });
});
