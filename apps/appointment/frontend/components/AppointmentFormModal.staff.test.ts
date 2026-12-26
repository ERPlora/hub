// APPOINTMENT-F04: opening an appointment never changes who it is with, even when Services no longer lists that
// professional for it; who does the services is looked at once the person changes them.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { BOOKED, READS, setup } from '../__tests__/appointment-form';
import { click, ionValue, page, settle } from '../__tests__/mount-appointment';

const ELIGIBLE = '/api/service/assignments/eligible';
const before = READS[ELIGIBLE]!;

beforeEach(() => {
  READS[ELIGIBLE] = [200, page([{ member_id: 's2', full_name: 'Bea Ruiz', duration: 30, price: 2000 }])];
});
afterEach(() => {
  READS[ELIGIBLE] = before;
});

const ANA = { id: 's1', label: 'Ana López' };
type Panel = Awaited<ReturnType<typeof setup>>;
const shown = (s: Panel) => [s.staffPicker().props('modelValue'), s.inDoc('appointment-form-staff-warning') !== null];

describe('AppointmentFormModal: the professional of an edited appointment', () => {
  it('stays as booked although only another one does the service today, and a note is saved alone', async () => {
    const s = await setup({ appointment: BOOKED });
    expect(shown(s)).toEqual([ANA, false]);
    await s.unfold('notes');
    await ionValue(s.field('notes'), 'Bring photo', 'ionInput');
    s.answer(200, BOOKED);
    await click(s.submit());
    expect(s.sent().filter((call) => call.method === 'POST').map((call) => call.body)).toEqual([{ id: 'a1', notes: 'Bring photo', confirm_overlap: false }]);
  });

  it('stays as booked on the second appointment opened in the same panel', async () => {
    const s = await setup({ appointment: BOOKED });
    await s.wrapper.setProps({ open: false });
    await s.wrapper.setProps({ appointment: { ...BOOKED, id: 'a2', services: [{ service_id: 'colour', name: 'Colour', price: 4500, duration_minutes: 60 }] }, open: true });
    await settle();
    expect(shown(s)).toEqual([ANA, false]);
  });

  it('goes with a warning once a service is added that they do not do', async () => {
    const s = await setup({ appointment: BOOKED });
    await s.addService('colour', 'Colour');
    expect(shown(s)).toEqual([null, true]);
  });
});
