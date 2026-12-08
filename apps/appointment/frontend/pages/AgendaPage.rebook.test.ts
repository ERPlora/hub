// APPOINTMENT-F17: after charging an appointment, the till sends the person to the agenda asking for the next
// appointment (`?rebook=<id>`): «New appointment» opens with that one's customer, services and professional.
import { describe, expect, it } from 'vitest';

import { BOOKED } from '../__tests__/appointment-form';
import type { Answers } from '../../../../base/frontend/__tests__/mount-in-shell';
import { EMPLOYEE, mountAppointment, OWNER, page } from '../__tests__/mount-appointment';
import type { LanesOut } from '../operations/agenda';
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
const LANES: LanesOut = { rows: page([]).rows, unassigned: 0, own_staff_id: null, sees_everyone: true, timezone: 'Europe/Madrid' };
const DETAIL = '/api/appointment/appointments/detail';
/** Today in the business's zone, as the agenda's day picker writes it. */
const TODAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date());

/** The agenda on `path`, with what the server answers to its calls from the start. */
async function openOn(path: string, answers: Answers = {}, session = OWNER, lanes = LANES) {
  const m = await mountAppointment(AgendaPage, { session, path, answers });
  await m.live();
  await m.result('appointment.settings.get', SETTINGS);
  await m.result('appointment.agenda.lanes', lanes);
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
        day: TODAY,
        staffId: 's1',
        staffName: 'Ana López',
        customer: { customer_id: 'c9', display_name: 'Lucía Pérez' },
        services: [{ id: 'cut', label: 'Haircut' }],
      },
    });
    // The address lets the request go, so that the next tap on the till asks again.
    expect(m.router.currentRoute.value.query).toEqual({});
  });

  it('opens on today even when the agenda shows another day', async () => {
    const m = await openOn('/appointment/agenda?date=2026-12-01&rebook=a1', { [DETAIL]: [200, BOOKED] });
    expect(m.panel().props('preset')).toMatchObject({ day: TODAY });
    expect(m.router.currentRoute.value.query).toEqual({ date: '2026-12-01' });
  });

  it('opens it for an employee too, once the agenda knows her own professional', async () => {
    const own = { ...LANES, rows: [{ staff_id: 's1', name: 'Ana López', color: '', takes_bookings: true }], own_staff_id: 's1', sees_everyone: false };
    const m = await openOn('/appointment/agenda?rebook=a1', { [DETAIL]: [200, BOOKED] }, EMPLOYEE, own);
    expect(m.sent().filter((call) => call.path === DETAIL)).toMatchObject([{ query: { id: 'a1' } }]);
    expect(m.panel().props()).toMatchObject({ open: true, appointment: null, preset: { staffId: 's1', services: [{ id: 'cut' }] } });
    expect(m.router.currentRoute.value.query).toEqual({});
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
