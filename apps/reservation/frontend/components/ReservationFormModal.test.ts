// RESERVATION-F06, F08, F23: the booking panel. «New reservation» asks for the Customer (Customers' own
// search, which also creates a card) or the guest's Name and Phone, the Date, the Time, the Party, the
// Duration, the Table (the free ones at that time, the ones that fit first), where it was booked and the
// notes; «Reserve» books it. A full slot asks first («Book anyway»); a refusal goes on top, a bad field
// under it, and what was typed stays. «Edit reservation» sends only what changed (or `no_table`), and a
// finished reservation only changes its notes.
import { Combo, ConfirmDialog, InlineFeedback } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { markedOnPress } from '../../../../base/frontend/__tests__/missing';
import { pick, picked } from '../../../../base/frontend/__tests__/date-time-fields';
import { itTellsTheCorrectedFieldApart } from '../../../../base/frontend/__tests__/same-words-refusal';
import CustomerSearch from '../../../customer/frontend/components/CustomerSearch.vue';
import { openBookingPanel } from '../__tests__/booking-panel';
import { click, type Control, ionValue, LUCIA, LUCIA_AT_WORK, pickCard, settle } from '../__tests__/mount-reservation';
import { freeTable, reservationRow } from '../__tests__/rows';
import en from '../locale/en.json';

const TABLES = {
  rows: [
    freeTable(),
    freeTable({ id: 't2', number: '2', label: '2 (Bar)', zone_name: 'Bar', capacity: 2, fits: false }),
    freeTable({ id: 't9', number: '9', label: '9 (Terrace)', free: false, taken_from: '20:00:00', taken_until: '22:00:00' }),
  ],
};

async function setup(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en', tables = TABLES) {
  const card = { id: 'c1', name: 'Lucía Pérez', phone: '+34600999888', email: 'lucia@x.es' };
  const m = await openBookingPanel({ props, locale, tables, card });
  const field = (name: string) => m.inDoc(`reservation-form-${name}`) as Control;
  const submit = () => m.inDoc('reservation-form-submit') as Control;
  const tablePicker = () => m.wrapper.findAllComponents(Combo).find((c) => c.props('testid') === 'reservation-form-table')!;
  return { ...m, field, submit, tablePicker };
}

async function fillNew(s: Awaited<ReturnType<typeof setup>>) {
  await ionValue(s.field('guest_name'), 'Ana García', 'ionInput');
  await ionValue(s.field('guest_phone'), '600 111 222', 'ionInput');
  await pick(s.field('time'), '21:00');
  await ionValue(s.field('party_size'), '4', 'ionInput');
}

describe('ReservationFormModal: New reservation', () => {
  it('asks for the guest, the date and time, the party, the table and the notes, as the old panel and more', async () => {
    const s = await setup();
    expect(s.inDoc('reservation-form')?.getAttribute('aria-label')).toBe('New reservation');
    expect([s.field('guest_name').label, s.field('guest_phone').label, s.field('date').label, s.field('time').label, s.field('party_size').label]).toEqual([
      'Name',
      'Phone',
      'Date',
      'Time',
      'Party',
    ]);
    expect(picked(s.field('date'))).toBe('2026-10-15');
    expect(s.field('party_size').value).toBe('2');
    expect(s.wrapper.findComponent(CustomerSearch).exists()).toBe(true);
    expect(s.tablePicker().props('label')).toBe('Table');
    expect(s.submit().textContent).toContain('Reserve');
    expect(await markedOnPress(s.submit())).toEqual(['guest_name', 'time']);
  });

  it.each([
    ['en', "Say who the reservation is for: a customer, or the guest's name."],
    ['es', 'Di para quién es la reserva: un cliente, o el nombre de quien reserva.'],
  ] as const)('without a customer or a name, the name says that a customer is fine too (%s, RESERVATION-F06)', async (locale, said) => {
    const s = await setup({}, locale);
    await click(s.submit());
    expect(s.field('guest_name').errorText).toBe(said);
  });

  it.each(['en', 'es'] as const)('the name field is not called like the customer search above it (%s, hub#4039)', async (locale) => {
    const s = await setup({}, locale);
    const search = s.inDoc('reservation-form-customer')?.querySelector('.reservation-form__label')?.textContent?.trim();
    expect(search).toBeTruthy();
    expect(s.field('guest_name').label).not.toBe(search);
  });

  it('draws every field with its box: outlined in md mode, never a bare line', async () => {
    const s = await setup();
    const controls = ['guest_name', 'guest_phone', 'guest_email', 'date', 'time', 'party_size', 'duration_minutes', 'notes', 'internal_notes'];
    const drawn = (name: string) => s.field(name) as Control & { fill?: string; mode?: string };
    expect(controls.map((name) => [name, drawn(name).fill, drawn(name).mode ?? drawn(name).getAttribute('mode')])).toEqual(
      controls.map((name) => [name, 'outline', 'md']),
    );
  });

  // The date and the time are the app's own calendar and time wheel, never the device's; both are needed to book, so
  // neither offers «Clear».
  it('the date and the time are the app’s pickers, shown as read', async () => {
    const s = await setup();
    await pick(s.field('time'), '21:00');
    expect([s.field('date'), s.field('time')].map((field) => [field.readonly, field.required])).toEqual([[true, true], [true, true]]);
    expect([s.field('date').value, s.field('time').value]).toEqual(['10/15/2026', expect.stringMatching(/^9:00\sPM$/)]);
  });

  it('offers the free tables at that time, the ones that fit first, saying their seats and zone', async () => {
    const s = await setup();
    await fillNew(s);
    const options = await (s.tablePicker().props('search') as (q: string) => Promise<unknown>)('ter');
    expect(s.sent().find((call) => call.path === '/api/reservation/availability/tables')?.query).toEqual({
      date: '2026-10-15',
      time: '21:00',
      party_size: '4',
      search: 'ter',
    });
    expect(options).toEqual([
      { id: 't5', label: '5 (Terrace)', hint: '4 seats · Terrace' },
      { id: 't2', label: '2 (Bar)', hint: '2 seats · Bar · too small for the party' },
    ]);
  });

  it('books the guest with the table and the wall-clock time', async () => {
    const s = await setup();
    await fillNew(s);
    s.tablePicker().vm.$emit('update:modelValue', { id: 't5', label: '5 (Terrace)' });
    await ionValue(s.field('notes'), 'Birthday', 'ionInput');
    const booked = reservationRow();
    s.answer(201, booked);
    await click(s.submit());
    expect(s.bodies('/api/reservation/reservations')).toEqual([
      {
        guest_name: 'Ana García',
        guest_phone: '600 111 222',
        guest_email: '',
        date: '2026-10-15',
        time: '21:00',
        party_size: 4,
        table_id: 't5',
        source: 'phone',
        notes: 'Birthday',
        internal_notes: '',
        overbook: false,
        attempt_key: expect.stringMatching(/^reservation-/),
      },
    ]);
    expect(s.wrapper.emitted('saved')?.[0]).toEqual([booked]);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('a customer whose card also names her company books in her own name, not the company’s', async () => {
    const s = await setup();
    await pickCard(s.wrapper, LUCIA_AT_WORK);
    expect(s.field('guest_name').value).toBe('Lucía Gómez');
    await pick(s.field('time'), '21:00');
    s.answer(201, reservationRow());
    await click(s.submit());
    expect(s.bodies('/api/reservation/reservations')[0]).toMatchObject({ customer_id: 'c2', guest_name: 'Lucía Gómez' });
  });

  it('a customer picked from Customers fills the guest and books with her card', async () => {
    const s = await setup();
    await pickCard(s.wrapper, LUCIA);
    expect([s.field('guest_name').value, s.field('guest_phone').value, s.field('guest_email').value]).toEqual([
      'Lucía Pérez',
      '+34600999888',
      'lucia@x.es',
    ]);
    await pick(s.field('time'), '21:00');
    s.answer(201, reservationRow());
    await click(s.submit());
    expect(s.bodies('/api/reservation/reservations')[0]).toMatchObject({ customer_id: 'c1', guest_name: 'Lucía Pérez' });
  });

  it('warns that the chosen table is small for the party, and still books it', async () => {
    const s = await setup();
    await fillNew(s);
    await (s.tablePicker().props('search') as (q: string) => Promise<unknown>)('');
    s.tablePicker().vm.$emit('update:modelValue', { id: 't2', label: '2 (Bar)' });
    await settle();
    expect(s.inDoc('reservation-form-small')?.textContent).toContain('Table 2 (Bar) has 2 seats for 4 guests.');
  });

  it('says one seat and one guest in the singular, and several in the plural', async () => {
    const tables = {
      rows: [
        freeTable({ id: 't1', number: '1', label: '1 (Bar)', zone_name: 'Bar', capacity: 1, fits: false }),
        freeTable({ id: 't3', number: '3', label: '3 (Bar)', zone_name: 'Bar', capacity: 2, fits: true }),
      ],
    };
    const said = async (locale: 'en' | 'es', party: string) => {
      const s = await setup({}, locale, tables);
      await ionValue(s.field('guest_name'), 'Ana García', 'ionInput');
      await pick(s.field('time'), '21:00');
      await ionValue(s.field('party_size'), party, 'ionInput');
      const options = (await (s.tablePicker().props('search') as (q: string) => Promise<unknown>)('')) as { hint: string }[];
      s.tablePicker().vm.$emit('update:modelValue', { id: 't1', label: '1 (Bar)' });
      await settle();
      return [...options.map((option) => option.hint), s.inDoc('reservation-form-small')?.textContent?.trim()];
    };
    expect(await said('en', '2')).toEqual(['1 seat · Bar · too small for the party', '2 seats · Bar', 'Table 1 (Bar) has 1 seat for 2 guests.']);
    expect(await said('es', '2')).toEqual([
      '1 plaza · Bar · pequeña para el grupo',
      '2 plazas · Bar',
      'La mesa 1 (Bar) tiene 1 plaza para 2 comensales.',
    ]);
  });

  it('asks before filling a full slot, and «Book anyway» books it', async () => {
    const s = await setup();
    await fillNew(s);
    const message = 'That time slot is fully booked for that date.';
    const hint = 'Send overbook as true to book this full slot anyway.';
    s.answer(409, { error: { code: 'reservation.no_capacity', message, fields: { time: message, overbook: hint } } });
    await click(s.submit());
    const confirm = s.wrapper.findAllComponents(ConfirmDialog).find((c) => c.props('testid') === 'reservation-overbook')!;
    expect([confirm.props('open'), confirm.props('message')]).toEqual([true, `${message} Book it anyway?`]);
    s.answer(201, reservationRow());
    confirm.vm.$emit('confirm');
    await settle();
    expect(s.bodies('/api/reservation/reservations').map((body) => (body as { overbook: boolean }).overbook)).toEqual([false, true]);
    expect(s.wrapper.emitted('saved')).toHaveLength(1);
  });

  it('a full slot the server does not let overbook is a plain refusal, said once under «Time»', async () => {
    const s = await setup();
    await fillNew(s);
    const message = 'That time slot is fully booked for that date.';
    s.answer(409, { error: { code: 'reservation.no_capacity', message, fields: { time: message } } });
    await click(s.submit());
    const confirm = s.wrapper.findAllComponents(ConfirmDialog).find((c) => c.props('testid') === 'reservation-overbook')!;
    expect(confirm.props('open')).toBe(false);
    expect(s.field('time').errorText).toBe(message);
    expect(s.inDoc('reservation-form-error')).toBeNull();
  });

  it('says the refusal of a field once, under it, keeping what was typed', async () => {
    const s = await setup();
    await fillNew(s);
    const message = 'This business requires a phone number for every reservation.';
    s.answer(409, { error: { code: 'reservation.phone_required', message, fields: { guest_phone: message } } });
    await click(s.submit());
    expect(s.field('guest_phone').errorText).toBe(message);
    expect(s.inDoc('reservation-form-error')).toBeNull();
    expect(s.field('guest_name').value).toBe('Ana García');
  });
});

describe('ReservationFormModal: Edit reservation', () => {
  it('sends only what changed, and can leave it without a table', async () => {
    const s = await setup({ reservation: reservationRow({ status: 'confirmed' }) });
    expect(s.inDoc('reservation-form')?.getAttribute('aria-label')).toBe('Edit reservation');
    expect([picked(s.field('time')), s.field('party_size').value, s.tablePicker().props('modelValue')]).toEqual([
      '21:00',
      '4',
      { id: 't5', label: '5 (Terrace)' },
    ]);
    expect(s.wrapper.findComponent(CustomerSearch).exists()).toBe(false);
    await pick(s.field('time'), '21:30');
    s.tablePicker().vm.$emit('update:modelValue', null);
    // A person presses Save once the field shows the table taken away.
    await settle();
    s.answer(200, reservationRow({ time: '21:30:00', table_id: null }));
    await click(s.submit());
    expect(s.bodies('/api/reservation/reservations/update')).toEqual([{ id: 'r1', time: '21:30', no_table: true, overbook: false }]);
  });

  it('a party or a length typed with a comma («1,5») is sent as typed, new or edited, for the server to refuse under it, never dropped', async () => {
    const s = await setup();
    await fillNew(s);
    await ionValue(s.field('party_size'), '1,5', 'ionInput');
    await ionValue(s.field('duration_minutes'), '1,5', 'ionInput');
    s.answer(422, { error: { code: 'invalid_payload', message: 'Check the highlighted details.', fields: { party_size: 'Enter a whole number.' } } });
    await click(s.submit());
    expect(s.sent().at(-1)?.body).toMatchObject({ party_size: '1,5', duration_minutes: '1,5' });
    const edit = await setup({ reservation: reservationRow({ status: 'confirmed' }) });
    await ionValue(edit.field('duration_minutes'), '1,5', 'ionInput');
    edit.answer(422, { error: { code: 'invalid_payload', message: 'Check the highlighted details.', fields: { duration_minutes: 'Enter a whole number.' } } });
    await click(edit.submit());
    expect(edit.bodies('/api/reservation/reservations/update').at(-1)).toMatchObject({ duration_minutes: '1,5' });
  });

  it('a seated reservation only changes its notes', async () => {
    const s = await setup({ reservation: reservationRow({ status: 'seated' }) });
    expect(s.inDoc('reservation-form-notes-only')?.textContent).toContain('This reservation is seated: only its notes can change.');
    expect([s.field('date').disabled, s.field('time').disabled, s.field('party_size').disabled, s.tablePicker().props('disabled')]).toEqual([true, true, true, true]);
    await ionValue(s.field('internal_notes'), 'VIP', 'ionInput');
    s.answer(200, reservationRow({ status: 'seated', internal_notes: 'VIP' }));
    await click(s.submit());
    expect(s.bodies('/api/reservation/reservations/update')).toEqual([{ id: 'r1', internal_notes: 'VIP', overbook: false }]);
  });

  it('speaks Spanish', async () => {
    const s = await setup({}, 'es');
    expect([s.field('guest_name').label, s.field('party_size').label, s.submit().textContent?.trim()]).toEqual(['Nombre', 'Pax', 'Reservar']);
  });
});

// RESERVATION-F09 and F13 (hub#862): opening a cancelled reservation says why it was cancelled, on top of
// «only its notes can change» — what the staff typed, as typed, or the book's release, translated.
describe('ReservationFormModal: why it was cancelled (RESERVATION-F09, F13)', () => {
  type Setup = Awaited<ReturnType<typeof setup>>;
  const banner = (s: Setup) =>
    s.wrapper.findAllComponents(InlineFeedback).find((c) => c.attributes('data-testid') === 'reservation-form-notes-only');

  it('says what the staff typed, as typed', async () => {
    const s = await setup({ reservation: reservationRow({ status: 'cancelled', cancellation_reason: 'Plans changed' }) });
    const reason = en.reservation.list.cancelReason.replace('{reason}', 'Plans changed');
    expect(banner(s)?.props('heading')).toBe(reason);
    expect(s.inDoc('reservation-form-notes-only')?.textContent).toContain(reason);
  });

  it('says the book released it because nobody confirmed it (the code `unconfirmed`, translated)', async () => {
    const s = await setup({ reservation: reservationRow({ status: 'cancelled', cancellation_reason: 'unconfirmed' }) }, 'es');
    // The Spanish words themselves, not the catalogue read back: a message left in English would pass that.
    expect(banner(s)?.props('heading')).toBe('Liberada: nunca se confirmó');
    expect(s.inDoc('reservation-form-notes-only')?.textContent).toContain('Liberada: nunca se confirmó');
  });

  it('says nothing more without a reason, or when it is not cancelled', async () => {
    for (const reservation of [
      reservationRow({ status: 'cancelled', cancellation_reason: '' }),
      reservationRow({ status: 'no_show', cancellation_reason: 'Plans changed' }),
    ]) {
      const s = await setup({ reservation });
      expect(banner(s)?.exists()).toBe(true);
      expect(banner(s)?.props('heading')).toBeUndefined();
      s.wrapper.unmount();
    }
  });
});

describe('ReservationFormModal: fields refused with the same words (hub#888)', () => {
  // A new reservation's fields, each refused under its own key; the table picker (a Combo) says the refusal of
  // `table_id`.
  const FIELD_OF: Record<string, string> = { table_id: 'table' };
  const KEYS = ['guest_name', 'guest_phone', 'guest_email', 'date', 'time', 'party_size', 'duration_minutes', 'table_id', 'notes', 'internal_notes'];
  itTellsTheCorrectedFieldApart(KEYS, async (locale, refusal) => {
    const s = await setup({}, locale);
    await fillNew(s);
    s.tablePicker().vm.$emit('update:modelValue', { id: 't5', label: '5 (Terrace)' });
    await settle();
    s.answer(422, refusal);
    return { field: (key) => s.field(FIELD_OF[key] ?? key), send: () => click(s.submit()), settle };
  }, 'table_id');
});

describe('ReservationFormModal: Android Back with unsaved changes (hub#1020, BASE-F05)', () => {
  it('as opened closes; a change asks; restored as opened closes again', async () => {
    const s = await setup();
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('reservation-form'),
      change: () => ionValue(s.field('guest_name'), 'Ana', 'ionInput'),
      restore: () => ionValue(s.field('guest_name'), '', 'ionInput'),
    });
  });
});
