// APPOINTMENT-F17: after charging an appointment, the till sends the person to the agenda asking for the next
// appointment (`?rebook=<id>`): «New appointment» opens with that one's customer, services and professional.
import { describe, expect, it } from 'vitest';

import { BOOKED } from '../__tests__/appointment-form';
import type { Answers } from '../../../../base/frontend/__tests__/mount-in-shell';
import { mountAppointment, OWNER, page } from '../__tests__/mount-appointment';
import type { SettingsOut } from '../operations/settings';
import AgendaPage from './AgendaPage.vue';
import AppointmentFormModal from '../components/AppointmentFormModal.vue';

const SETTINGS: SettingsOut = {
  default_duration: 60,
  min_booking_notice: 60,
  max_advance_booking: 90,
  allow_overlapping: true,
  allow_customer_cancellation: true,
  offer_rebooking: true,
  cancellation_notice_hours: 24,
  calendar_start_hour: 9,
  calendar_end_hour: 19,
  slot_interval: 15,
  auto_confirm_online: true,
  timezone: 'Europe/Madrid',
};
const LANES = { rows: page([]).rows, unassigned: 0, own_staff_id: null, sees_everyone: true, timezone: 'Europe/Madrid' };
const DETAIL = '/api/appointment/appointments/detail';

/** The agenda on `path`, with what the server answers to its calls from the start. */
async function openOn(path: string, answers: Answers = {}, session = OWNER) {
  const m = await mountAppointment(AgendaPage, { session, path, answers });
  await m.live();
  await m.result('appointment.settings.get', SETTINGS);
  await m.result('appointment.agenda.lanes', LANES);
  await m.reopen();
  return { ...m, panel: () => m.wrapper.findComponent(AppointmentFormModal) };
}

describe('AgendaPage: the next appointment of the one just charged', () => {
  it('opens «New appointment» with the customer, the services and the professional of that one, on today', async () => {
    const m = await openOn('/appointment/agenda?rebook=a1', { [DETAIL]: [200, BOOKED] });

    expect(m.sent().filter((call) => call.path === DETAIL)).toMatchObject([{ query: { id: 'a1' } }]);
    expect(m.panel().props()).toMatchObject({
      open: true,
      appointment: null,
      preset: {
        day: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        staffId: 's1',
        staffName: 'Ana López',
        customer: { customer_id: 'c9', display_name: 'Lucía Pérez' },
        services: [{ id: 'cut', label: 'Haircut' }],
      },
    });
    // The address lets the request go, so that the next tap on the till asks again.
    expect(m.router.currentRoute.value.query).toEqual({});
  });

  it('keeps the day the address names', async () => {
    const m = await openOn('/appointment/agenda?date=2026-12-01&rebook=a1', { [DETAIL]: [200, BOOKED] });
    expect(m.panel().props('preset')).toMatchObject({ day: '2026-12-01' });
    expect(m.router.currentRoute.value.query).toEqual({ date: '2026-12-01' });
  });

  it('says so and opens nothing when that appointment can no longer be read', async () => {
    const m = await openOn('/appointment/agenda?rebook=gone', { [DETAIL]: [404, { error: { code: 'not_found', message: 'Not found' } }] });
    expect(m.panel().props('open')).toBe(false);
    expect(m.find('appointment-agenda-notice').text()).toContain('That appointment could no longer be read');
    expect(m.router.currentRoute.value.query).toEqual({});
  });

  it('opens nothing for a person who may not book', async () => {
    const m = await openOn('/appointment/agenda?rebook=a1', { [DETAIL]: [200, BOOKED] }, NO_BOOKING);
    expect(m.sent().some((call) => call.path === DETAIL)).toBe(false);
    expect(m.panel().props('open')).toBe(false);
    expect(m.router.currentRoute.value.query).toEqual({});
  });
});

/** An employee whose account has no record of a professional: she sees the agenda and books nothing. */
const NO_BOOKING = {
  ...OWNER,
  permissions: ['appointment.view_appointment', 'appointment.view_own_appointment'],
};
