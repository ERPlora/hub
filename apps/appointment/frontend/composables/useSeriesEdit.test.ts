// «This and all following» (APPOINTMENT-F14), saved the same from the panel and from a drag.
import { describe, expect, it } from 'vitest';

import { BOOKED } from '../__tests__/appointment-form';
import { mountComposable } from '../__tests__/mount-appointment';
import { useSeriesEdit } from './useSeriesEdit';

describe('useSeriesEdit', () => {
  it('edits the series from the date of the appointment and says what it did', async () => {
    let edit!: ReturnType<typeof useSeriesEdit>;
    const s = await mountComposable(() => {
      edit = useSeriesEdit();
    });
    s.answer(200, { recurring: { staff_name: 'Bea Ruiz' }, moved: 2, cancelled: 0, locked: 0, charged: 0, open_check: 0, started: 0, skipped: [], booked: 0, not_booked: [], next_from: null });
    const outcome = await edit.run({ ...BOOKED, recurring_id: 'r1', occurrence_date: '2026-10-19' }, { staff_id: 's2' });
    expect(s.sent()).toMatchObject([{ path: '/api/appointment/recurring/update', body: { id: 'r1', from_date: '2026-10-19', staff_id: 's2' } }]);
    expect(outcome).toEqual({ summary: '2 appointments now with Bea Ruiz', skipped: [], more: '' });
  });
});
