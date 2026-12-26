// The answer of a new reservation or a waitlist entry lost on its way (RESERVATION-F06, F14): the server made it, the
// connection was cut and pressing again booked the guest twice, or refused the table as taken by her own booking. The
// window says that it could not be confirmed, and pressing again is the same attempt, which the server answers with
// what it had made. Opened again, it is another one.
import { ConfirmDialog } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { itAnswersALostWrite } from '../../../../base/frontend/__tests__/attempts';
import { pick } from '../../../../base/frontend/__tests__/date-time-fields';
import { openBookingPanel } from '../__tests__/booking-panel';
import { click, type Control, ionValue, mountOpenForm, settle } from '../__tests__/mount-reservation';
import { entryRow, reservationRow } from '../__tests__/rows';
import WaitlistFormModal from './WaitlistFormModal.vue';

const LOST = () => Promise.reject(new TypeError('Failed to fetch'));
const keysOf = (bodies: unknown[]) => bodies.map((body) => (body as { attempt_key?: string }).attempt_key);

async function lostBooking(locale: 'en' | 'es' = 'en') {
  const m = await openBookingPanel({ locale, tables: { rows: [] }, card: {} });
  const field = (name: string) => m.inDoc(`reservation-form-${name}`) as Control;
  const fill = async () => {
    await ionValue(field('guest_name'), 'Ana García', 'ionInput');
    await pick(field('time'), '21:00');
  };
  const press = () => click(m.inDoc('reservation-form-submit') as Control);
  m.net.onApi(LOST);
  await fill();
  await press();
  return {
    ...m,
    fill,
    press,
    change: () => ionValue(field('party_size'), '6', 'ionInput'),
    error: () => m.inDoc('reservation-form-error')?.textContent?.trim(),
    keys: () => keysOf(m.bodies('/api/reservation/reservations')),
  };
}

async function lostEntry(locale: 'en' | 'es' = 'en') {
  const m = await mountOpenForm(WaitlistFormModal, { props: { day: '2026-10-15' }, locale });
  const field = (name: string) => m.inDoc(`reservation-waitlist-form-${name}`) as Control;
  const fill = async () => {
    await ionValue(field('guest_name'), 'Luis Pérez', 'ionInput');
    await pick(field('preferred_time'), '21:00');
  };
  const press = () => click(m.inDoc('reservation-waitlist-form-submit') as Control);
  m.net.onApi(LOST);
  await fill();
  await press();
  return {
    ...m,
    fill,
    press,
    change: () => ionValue(field('party_size'), '5', 'ionInput'),
    error: () => m.inDoc('reservation-waitlist-form-error')?.textContent?.trim(),
    keys: () => keysOf(m.sent().map((call) => call.body)),
  };
}

describe('a new reservation whose answer is lost on its way', () => {
  itAnswersALostWrite({
    said: {
      en: 'We couldn’t confirm whether the reservation was made. Booking again won’t book it twice.',
      es: 'No hemos podido confirmar si la reserva se hizo. Si vuelves a reservar no se duplicará.',
    },
    key: /^reservation-[0-9a-f-]{36}$/,
    made: [201, reservationRow()],
    reused: 'reservation.attempt_key_reused',
    lostOnce: lostBooking,
  });

  it('booked anyway in a full slot, pressing «Reserve» again is that same attempt, still booking it anyway', async () => {
    const m = await openBookingPanel({ tables: { rows: [] }, card: {} });
    const field = (name: string) => m.inDoc(`reservation-form-${name}`) as Control;
    await ionValue(field('guest_name'), 'Ana García', 'ionInput');
    await pick(field('time'), '21:00');
    const full = 'That time slot is fully booked for that date.';
    m.answer(409, { error: { code: 'reservation.no_capacity', message: full, fields: { time: full, overbook: 'Send overbook.' } } });
    await click(m.inDoc('reservation-form-submit') as Control);
    m.net.onApi(LOST);
    m.wrapper.findAllComponents(ConfirmDialog).find((c) => c.props('testid') === 'reservation-overbook')!.vm.$emit('confirm');
    await settle();
    m.answer(201, reservationRow());
    await click(m.inDoc('reservation-form-submit') as Control);
    const sent = m.bodies('/api/reservation/reservations') as { overbook: boolean; attempt_key: string }[];
    expect(sent.map((body) => body.overbook)).toEqual([false, true, true]);
    expect(sent[2].attempt_key).toBe(sent[1].attempt_key);
    expect(m.wrapper.emitted('saved')).toHaveLength(1);
  });
});

describe('a waitlist entry whose answer is lost on its way', () => {
  itAnswersALostWrite({
    said: {
      en: 'We couldn’t confirm whether the guest was added to the waitlist. Adding again won’t put them on it twice.',
      es: 'No hemos podido confirmar si se apuntó en la lista de espera. Si vuelves a añadir, no se apuntará dos veces.',
    },
    key: /^reservation-waitlist-[0-9a-f-]{36}$/,
    made: [201, entryRow()],
    reused: 'reservation.attempt_key_reused',
    lostOnce: lostEntry,
  });
});
