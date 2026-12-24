// APPOINTMENT-F17: «New appointment» opened for the appointment just charged at the till, with its customer, its
// services and its professional already chosen, so that only the day and the time are picked.
import { describe, expect, it } from 'vitest';

import { markedOnPress } from '../../../../base/frontend/__tests__/missing';
import type { Answers } from '../../../../base/frontend/__tests__/mount-in-shell';

import { BOOKED, READS, setup } from '../__tests__/appointment-form';
import { click, page, settle } from '../__tests__/mount-appointment';

/** Closes the panel, points the server's answers and opens it again: it asks then, once. */
async function reopened(s: Awaited<ReturnType<typeof setup>>, answers: Answers) {
  await s.wrapper.setProps({ open: false });
  s.answerBy(answers);
  await s.wrapper.setProps({ open: true });
  await s.businessIn();
}

const LUCIA = {
  customer_id: 'c9',
  customer_name: 'Lucía Pérez',
  display_name: 'Lucía Pérez',
  customer_tax_id: '',
  customer_address: '',
  customer_country: '',
};

/** What Services answers of the haircut and of Ana doing it (45 minutes at €35, her own terms). */
const ANAS_TERMS: Record<string, [number, unknown]> = {
  ...READS,
  '/api/service/services/detail': [200, { id: 'cut', name: 'Haircut', price: 2000, duration_minutes: 30 }],
  '/api/service/assignments/eligible': [200, page([{ member_id: 's1', full_name: 'Ana López', color: '', custom_duration: 45, custom_price: 3500, is_primary: true, duration: 45, price: 3500 }])],
};

const REBOOKING = {
  day: '2026-10-14',
  customer: LUCIA,
  services: [{ id: 'cut', label: 'Haircut' }],
  staffId: 's1',
  staffName: 'Ana López',
};

describe('AppointmentFormModal: the next appointment of the one just charged', () => {
  it('opens with its customer, services and professional, at the professional’s own length and price', async () => {
    const s = await setup({ preset: REBOOKING });
    await reopened(s, ANAS_TERMS);
    expect(s.inDoc('customer-search-trigger')?.textContent?.trim()).toBe('Lucía Pérez');
    expect(s.inDoc('appointment-form-service-cut')).not.toBeNull();
    expect(s.staffPicker().props('modelValue')).toEqual({ id: 's1', label: 'Ana López' });
    expect([s.kept('day'), s.kept('time')]).toEqual(['2026-10-14', '']);
    expect(s.held()).toBe('45');
    expect(s.inDoc('appointment-form-total')?.textContent).toContain('€35.00');
    expect(await markedOnPress(s.submit())).toEqual(['start']);
  });

  it('books with everything it opened with once the time is picked', async () => {
    const s = await setup({ preset: REBOOKING });
    await reopened(s, { ...ANAS_TERMS, '/api/appointment/appointments': [201, BOOKED] });
    await s.pick('day', '2026-10-19');
    await s.pick('time', '10:00');
    expect(s.submit().disabled).toBe(false);
    await click(s.submit());
    await settle();
    expect(s.sent().filter((call) => call.path === '/api/appointment/appointments')).toEqual([
      {
        method: 'POST',
        path: '/api/appointment/appointments',
        query: {},
        body: {
          customer_id: 'c9',
          services: [{ service_id: 'cut' }],
          staff_id: 's1',
          start: '2026-10-19T10:00',
          notes: '',
          internal_notes: '',
          confirm_overlap: false,
        },
      },
    ]);
  });

  it('shows the catalog’s length and price when the professional has no terms of her own for a service', async () => {
    const s = await setup({ preset: REBOOKING });
    await reopened(s, ANAS_TERMS);
    s.answerBy({ ...READS, '/api/service/services/detail': [200, { id: 'cut', name: 'Haircut', price: 2000, duration_minutes: 30 }] });
    await s.pickStaff('s2', 'Bea Ruiz');
    expect([s.held(), s.inDoc('appointment-form-total')?.textContent]).toEqual(['30', 'Total: €20.00']);
  });
});
