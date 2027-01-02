// APPOINTMENT-F10 «Ver el historial de una cita»: every change with its time on the business's clock, who
// did it («Requested by the customer» when she asked) and what changed — from which professional or
// service to which, the new time and the reason. Loading, empty and error (with Retry) states.
import { describe, expect, it } from 'vitest';

import type { HistoryOut } from '../../../../frontend/generated/operation-types/appointment';
import { errorFrame, mountAppointment, page, settle } from '../__tests__/mount-appointment';
import AppointmentHistory from './AppointmentHistory.vue';

const OP = 'appointment.appointment.history';
const line = (over: Partial<HistoryOut>): HistoryOut => ({
  id: 'h1',
  action: 'created',
  at: '2026-10-19T09:00:00+02:00',
  actor: 'Ana López',
  by_customer: false,
  by_platform: false,
  reason: '',
  old_value: {},
  new_value: {},
  ...over,
});

async function setup(locale: 'en' | 'es' = 'en') {
  const m = await mountAppointment(AppointmentHistory, { props: { appointmentId: 'a1' }, locale });
  await m.live();
  const entries = () => m.wrapper.findAll('[data-testid="appointment-history-entry"]').map((e) => e.text().replace(/\s+/g, ' ').trim());
  return { ...m, entries };
}

describe('AppointmentHistory', () => {
  it('follows the history of its appointment, a hundred lines at most', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ id: 'a1', limit: 100 }]);
    expect(s.find('appointment-history-loading').exists()).toBe(true);
  });

  it('says what changed, when and who did it', async () => {
    const s = await setup();
    await s.result(
      OP,
      page([
        line({}),
        line({ id: 'h2', action: 'rescheduled', new_value: { start: '2026-10-19T11:15:00+02:00' } }),
        line({ id: 'h3', action: 'staff_changed', old_value: { staff: 'Ana López' }, new_value: { staff: 'Bea Ruiz' } }),
        line({ id: 'h4', action: 'cancelled', actor: '', by_customer: true, reason: 'Ill' }),
      ]),
    );
    expect(s.entries()).toEqual([
      expect.stringMatching(/Booked.*9:00 AM.*Ana López/),
      expect.stringMatching(/Time changed.*New time.*11:15 AM/),
      expect.stringMatching(/Professional changed.*Ana López → Bea Ruiz/),
      expect.stringMatching(/Cancelled.*Requested by the customer.*Reason.*Ill/),
    ]);
  });

  it.each([
    ['en', 'Duration changed', 'Duration: 30 min → 60 min', 'New time'],
    ['es', 'Cambio de duración', 'Duración: 30 min → 60 min', 'Nueva hora'],
  ] as const)('says the length before and now, and no time, when only the length changed (%s)', async (locale, title, change, time) => {
    const s = await setup(locale);
    const start = '2026-12-29T17:00:00+01:00';
    await s.result(OP, page([line({ action: 'rescheduled', old_value: { start, duration_minutes: 30 }, new_value: { start, duration_minutes: 60 } })]));
    expect(s.entries()[0].startsWith(title)).toBe(true);
    expect(s.entries()[0].endsWith(change)).toBe(true);
    expect(s.entries()[0]).not.toContain(time);
  });

  it('says both when the time and the length changed, and only the time when the length stayed', async () => {
    const s = await setup('es');
    const [was, now] = ['2026-12-29T17:00:00+01:00', '2026-12-29T18:30:00+01:00'];
    await s.result(
      OP,
      page([
        line({ action: 'rescheduled', old_value: { start: was, duration_minutes: 30 }, new_value: { start: now, duration_minutes: 60 } }),
        line({ id: 'h2', action: 'rescheduled', old_value: { start: was, duration_minutes: 30 }, new_value: { start: now, duration_minutes: 30 } }),
      ]),
    );
    expect(s.entries()).toEqual([
      expect.stringMatching(/^Cambio de hora y duración.*Nueva hora: .*18:30 · Duración: 30 min → 60 min$/),
      expect.stringMatching(/^Cambio de hora.*Nueva hora: .*18:30$/),
    ]);
    expect(s.entries()[1]).not.toContain('uración');
  });

  it('says only the time of an old line that kept no length before', async () => {
    const s = await setup('es');
    const [was, now] = ['2026-12-29T17:00:00+01:00', '2026-12-29T18:30:00+01:00'];
    await s.result(OP, page([line({ action: 'rescheduled', old_value: { start: was }, new_value: { start: now, duration_minutes: 60 } })]));
    expect(s.entries()[0]).toMatch(/^Cambio de hora(?! y duración).*Nueva hora: .*18:30$/);
    expect(s.entries()[0]).not.toContain('uración');
  });

  it('says the platform did what the system, an automation or a recovery did, and names a person or a key', async () => {
    const s = await setup('es');
    await s.result(
      OP,
      page([
        line({ actor: 'system', by_platform: true }),
        line({ id: 'h2', action: 'cancelled', actor: 'flow_run:0199e7a0-0000-7000-8000-000000000001', by_platform: true }),
        line({ id: 'h3', action: 'restored', actor: 'copy_recovery:0199e7a0-0000-7000-8000-000000000002', by_platform: true }),
        line({ id: 'h4', action: 'confirmed', actor: 'API · Zapier' }),
        line({ id: 'h5', action: 'rescheduled', actor: 'Ana López' }),
      ]),
    );
    expect(s.entries()).toEqual([
      expect.stringMatching(/^Reservada.*9:00 · Lo hizo la plataforma$/),
      expect.stringMatching(/^Cancelada.*9:00 · Lo hizo la plataforma$/),
      expect.stringMatching(/^Recuperada.*9:00 · Lo hizo la plataforma$/),
      expect.stringMatching(/^Confirmada.*9:00 · API · Zapier$/),
      expect.stringMatching(/^Cambio de hora.*9:00 · Ana López$/),
    ]);
  });

  it('says when a deleted appointment came back from a copy of the business', async () => {
    const s = await setup('es');
    await s.result(
      OP,
      page([
        line({ action: 'deleted' }),
        line({ id: 'h2', action: 'restored', actor: 'copy_recovery:0199e7a0-0000-7000-8000-000000000002', by_platform: true }),
      ]),
    );
    expect(s.entries()).toEqual([
      expect.stringMatching(/^Borrada.*Ana López$/),
      expect.stringMatching(/^Recuperada.*Lo hizo la plataforma$/),
    ]);
  });

  it('in Spanish, empty, and failing with Retry', async () => {
    const s = await setup('es');
    await s.result(OP, page([]));
    expect(s.find('appointment-history-empty').text()).toBe('Esta cita aún no tiene cambios registrados.');
    s.net.lastStream().push(errorFrame(s.subId(OP), 'appointment.boom'));
    await settle();
    expect(s.find('appointment-history-error').text()).toContain('No se pudo cargar el historial de la cita.');
  });

  it('says it cannot load, with Retry, not that nothing changed, when the server answers the live connection with an error first', async () => {
    const m = await mountAppointment(AppointmentHistory, { props: { appointmentId: 'a1' }, locale: 'en' });
    m.net.refuseLive(() => new Response('Service unavailable', { status: 503 }));
    await m.clock.advance(150);
    await settle();
    expect(m.wrapper.find('[data-testid="appointment-history-empty"]').exists()).toBe(false);
    const error = m.find('appointment-history-error');
    expect([error.text().includes('The appointment history could not be loaded.'), error.find('ion-button').exists()]).toEqual([true, true]);
  });
});
