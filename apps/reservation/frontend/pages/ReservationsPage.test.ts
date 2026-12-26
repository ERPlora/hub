// Reservations → Reservations (WORKBOOK «Pantallas · Reservas»; RESERVATION-F05 to F12, F20): the book of a
// day on the business's clock — the day bar with its figures, the reservations by time with Guest, Date, Time,
// Phone, Party, Table and Status; «Search guest or phone…» looks through the whole book;
// «New reservation»; per row Confirm, Seat, Complete, Cancel, No-show, Edit and Delete as its status and
// the person allow. Empty: «No reservations this day» with «New reservation»; searching without matches,
// «Clear filters».
import { DataTable, EmptyState } from '@erplora/ui/components';
import { toastError, toastSuccess } from '@erplora/ui/shell';
import { columnHeaders, openRow, rowCells } from '@erplora/ui/testing/data-table';
import type { DOMWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { itFillsThePage } from '../__tests__/list-fills-the-page';
import {
  click,
  EMPLOYEE,
  flush,
  itPaintsTheTabsItsSessionOpens,
  type MountOptions,
  mountReservation,
  OWNER,
  page,
} from '../__tests__/mount-reservation';
import { dayOut, reservationRow, settingsOut } from '../__tests__/rows';
import DayBar from '../components/DayBar.vue';
import en from '../locale/en.json';
import ReservationFormModal from '../components/ReservationFormModal.vue';
import StepDialog from '../components/StepDialog.vue';
import ReservationsPage from './ReservationsPage.vue';
import { rowButtonNames } from '../../../../base/frontend/__tests__/mount-base';
import { layOutPhone, layOutTables } from '../../../../frontend/testing/table-box';

const OP = 'reservation.reservation.list';
/** Thursday 15 October 2026, 12:00 in Madrid. */
const NOW = new Date('2026-10-15T10:00:00Z');
const PENDING = reservationRow();
const SEATED = reservationRow({ id: 'r2', guest_name: '', time: '13:30:00', status: 'seated', table_id: null, table_label: '', party_size: 2 });

async function setup(options: MountOptions = {}) {
  const m = await mountReservation(ReservationsPage, { path: '/reservation/reservations', ...options });
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const rows = () => m.wrapper.findAll('[data-testid="reservation-list-row"]');
  const cells = (i: number) => rowCells(m.wrapper, rows()[i].attributes('data-id')!);
  const show = async (list: unknown[], total = list.length) => {
    await m.result('reservation.settings.get', settingsOut());
    await m.result('reservation.availability.day', dayOut());
    await m.result(OP, page(list, total));
  };
  const action = (actionId: string, row: unknown) => {
    table().vm.$emit('action', { actionId, row });
    return flush();
  };
  const visible = (row: unknown) =>
    prop<Array<{ id: string; hidden?: (r: unknown) => boolean }>>('actions')
      .filter((a) => !a.hidden?.(row))
      .map((a) => a.id);
  return { ...m, table, prop, rows, cells, show, action, visible, list: () => m.params(OP) };
}

describe('ReservationsPage: whom an action is for', () => {
  it('each row action tells a screen reader whose reservation it is, its short words first', async () => {
    const s = await setup();
    await s.show([PENDING, SEATED]);
    expect(['r1', 'r2'].map((id) => rowButtonNames(s.wrapper.element, `reservation-list-row-${id}`))).toEqual([
      { confirm: 'Confirm: Ana García', seat: 'Seat: Ana García', expand: 'Show hidden fields: Ana García' },
      { complete: 'Complete: Deleted customer', edit: 'Edit: Deleted customer', expand: 'Show hidden fields: Deleted customer' },
    ]);
  });
});

describe('ReservationsPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('opens on today’s book, by day and time, with its figures', async () => {
    const s = await setup();
    expect(s.list()).toEqual([{ date_from: '2026-10-15', date_to: '2026-10-15', sort: 'starts_at', limit: 50, offset: 0 }]);
    expect(s.params('reservation.availability.day')).toEqual([{ date: '2026-10-15' }]);
    await s.show([PENDING, SEATED]);
    expect(s.prop<Array<{ key: string; label: string }>>('columns').map((c) => [c.key, c.label])).toEqual([
      ['guest_name', 'Guest'],
      ['date', 'Date'],
      ['time', 'Time'],
      ['guest_phone', 'Phone'],
      ['party_size', 'Party'],
      ['table', 'Table'],
      ['status', 'Status'],
      ['source', 'Booked through'],
    ]);
    expect(s.cells(0)).toEqual(['Ana García', '10/15/2026', '9:00 PM', '+34 600 111 222', '4', '5 (Terrace)', 'Pending']);
    expect(s.cells(1)).toEqual(['Deleted customer', '10/15/2026', '1:30 PM', '+34 600 111 222', '2', '—', 'Seated']);
    expect([s.prop('searchPlaceholder'), s.prop<{ add: string }>('labels').add]).toEqual(['Search guest or phone…', 'New reservation']);
    expect(s.wrapper.findComponent(DayBar).props()).toMatchObject({ day: '2026-10-15', today: '2026-10-15', now: '12:00' });
  });

  it('paints the guest’s phone as Customers does, in the list and, on a phone, when the row opens (+34 600 111 222)', async () => {
    const JOHN = reservationRow({ id: 'r3', guest_name: 'John Smith', guest_phone: '+447911123456' });
    const s = await setup();
    await s.show([PENDING, JOHN]);
    expect([s.cells(0)[3], s.cells(1)[3]]).toEqual(['+34 600 111 222', '+44 791 112 3456']);
    vi.restoreAllMocks();
    layOutPhone();
    const phone = await setup();
    await phone.show([PENDING, JOHN]);
    expect([(await openRow(phone.wrapper, 'r1')).Phone, (await openRow(phone.wrapper, 'r3')).Phone]).toEqual(['+34 600 111 222', '+44 791 112 3456']);
  });

  it('on a phone keeps the guest, the time and the row’s actions, and opens with the rest', async () => {
    layOutPhone();
    const s = await setup();
    await s.show([PENDING]);
    expect(columnHeaders(s.wrapper)).toEqual(['Guest', 'Time']);
    expect(Object.keys(await openRow(s.wrapper, 'r1'))).toEqual(['Date', 'Phone', 'Party', 'Table', 'Status', 'Booked through']);
  });

  it('a wider box gives the time, the party, the table and the status first; the date and the phone come next', async () => {
    layOutTables(620);
    const s = await setup();
    await s.show([PENDING]);
    expect(columnHeaders(s.wrapper)).toEqual(['Guest', 'Time', 'Party', 'Table', 'Status']);
    vi.restoreAllMocks();
    layOutTables(800);
    const wider = await setup();
    await wider.show([PENDING]);
    expect(columnHeaders(wider.wrapper)).toEqual(['Guest', 'Date', 'Time', 'Phone', 'Party', 'Table', 'Status']);
  });

  it('moves to another day with the bar, and a search looks through the whole book', async () => {
    const s = await setup();
    await s.show([PENDING]);
    s.wrapper.findComponent(DayBar).vm.$emit('update:day', '2026-10-16');
    await flush();
    expect(s.list()).toEqual([{ date_from: '2026-10-16', date_to: '2026-10-16', sort: 'starts_at', limit: 50, offset: 0 }]);
    expect(s.params('reservation.availability.day')).toEqual([{ date: '2026-10-16' }]);
    s.table().vm.$emit('update:search', 'ana');
    s.table().vm.$emit('filtersChange', { status: 'pending', party_size_from: '2', time: '21' });
    await flush();
    expect(s.list()).toEqual([{ search: 'ana', status: 'pending', party_size_from: 2, time: '21', sort: 'starts_at', limit: 50, offset: 0 }]);
  });

  it('offers each row the steps its status allows; the host never deletes', async () => {
    const s = await setup();
    await s.show([PENDING]);
    expect(s.visible(PENDING)).toEqual(['confirm', 'seat', 'cancel', 'no_show', 'edit', 'delete']);
    expect(s.visible(reservationRow({ status: 'confirmed' }))).toEqual(['seat', 'cancel', 'no_show', 'edit', 'delete']);
    expect(s.visible(SEATED)).toEqual(['complete', 'edit', 'delete']);
    expect(s.visible(reservationRow({ status: 'cancelled' }))).toEqual(['edit', 'delete']);
    const host = await setup({ session: EMPLOYEE });
    await host.show([PENDING]);
    expect(host.visible(PENDING)).toEqual(['confirm', 'seat', 'cancel', 'no_show', 'edit']);
  });

  it('confirms, seats and completes at once, and says what became of each in a toast that leaves the list where it is', async () => {
    const s = await setup();
    await s.show([PENDING]);
    s.answer(200, reservationRow({ status: 'confirmed' }));
    await s.action('confirm', PENDING);
    s.answer(200, { ...reservationRow({ status: 'seated', table_session_id: 'ts1' }), check_open: true });
    await s.action('seat', PENDING);
    s.answer(200, reservationRow({ status: 'completed' }));
    await s.action('complete', SEATED);
    await flush();
    expect(s.sent().map((call) => [call.path, call.body])).toEqual([
      ['/api/reservation/reservations/confirm', { id: 'r1' }],
      ['/api/reservation/reservations/seat', { id: 'r1' }],
      ['/api/reservation/reservations/complete', { id: SEATED.id }],
    ]);
    expect(vi.mocked(toastSuccess).mock.calls.map(([said]) => said)).toEqual([
      'Ana García: Confirmed.',
      'Ana García is seated at table 5 (Terrace): its check is open in Sales.',
      'Ana García: Completed.',
    ]);
    expect(s.find('reservation-list-outcome').exists()).toBe(false);
  });

  it('a party that had already sat down and left is seated without saying a check is open', async () => {
    const s = await setup();
    await s.show([PENDING]);
    s.answer(200, { ...reservationRow({ status: 'seated', table_session_id: 'ts1' }), check_open: false });
    await s.action('seat', PENDING);
    await flush();
    expect(toastSuccess).toHaveBeenCalledWith('Ana García is seated.');
  });

  it('in Spanish the seated notice speaks of the reservation, so it reads right whoever the guest is', async () => {
    const s = await setup({ session: { ...OWNER, language: 'es' }, locale: 'es' });
    const marta = reservationRow({ guest_name: 'Marta Ruiz', table_label: '1 (Sala)', status: 'confirmed' });
    await s.show([marta]);
    s.answer(200, { ...marta, status: 'seated', table_session_id: 'ts1', check_open: true });
    await s.action('seat', marta);
    await flush();
    expect(toastSuccess).toHaveBeenLastCalledWith('Reserva de Marta Ruiz sentada en la mesa 1 (Sala): su cuenta está abierta en Ventas.');
    s.answer(200, { ...marta, status: 'seated', table_id: null, table_label: '', table_session_id: null, check_open: false });
    await s.action('seat', marta);
    await flush();
    expect(toastSuccess).toHaveBeenLastCalledWith('Reserva de Marta Ruiz sentada.');
  });

  it('a refused step says why in a toast, which leaves the list where it is', async () => {
    const s = await setup();
    await s.show([PENDING]);
    s.answer(409, { error: { code: 'reservation.table_not_free', message: 'Table 5 (Terrace) is taken right now.' } });
    await s.action('seat', PENDING);
    await flush();
    expect(toastError).toHaveBeenCalledOnce();
    expect(toastError).toHaveBeenCalledWith('Table 5 (Terrace) is taken right now.');
    expect(s.find('reservation-list-page-error').exists()).toBe(false);
  });

  it('cancelling, a no-show and deleting ask first; Edit and a row open the reservation', async () => {
    const s = await setup();
    await s.show([PENDING, SEATED]);
    await s.action('cancel', PENDING);
    const step = () => s.wrapper.findComponent(StepDialog);
    expect([step().props('kind'), step().props('open'), step().props('reservation')]).toEqual(['cancel', true, PENDING]);
    await s.action('no_show', PENDING);
    expect(step().props('kind')).toBe('no_show');
    await s.action('delete', PENDING);
    expect(step().props('kind')).toBe('delete');
    const form = () => s.wrapper.findComponent(ReservationFormModal);
    await s.action('edit', PENDING);
    expect([form().props('open'), form().props('reservation')]).toEqual([true, PENDING]);
    form().vm.$emit('update:open', false);
    s.table().vm.$emit('rowClick', SEATED);
    await flush();
    expect(form().props('reservation')).toEqual(SEATED);
  });

  it('«New reservation» opens an empty one on the day of the book', async () => {
    const s = await setup();
    await s.show([PENDING]);
    s.table().vm.$emit('add');
    await flush();
    const form = s.wrapper.findComponent(ReservationFormModal);
    expect([form.props('open'), form.props('reservation'), form.props('day')]).toEqual([true, null, '2026-10-15']);
  });

  it('an empty day says so and offers a new one; a search without matches offers to clear it', async () => {
    const s = await setup();
    await s.show([]);
    const empty = () => s.wrapper.findComponent(EmptyState);
    expect([empty().props('heading'), empty().props('message')]).toEqual([
      'No reservations this day',
      'Bookings you take by phone, online or at the door show up here, with the table held for the guest until they arrive.',
    ]);
    await click(s.find('reservation-list-empty-new').element);
    expect(s.wrapper.findComponent(ReservationFormModal).props('open')).toBe(true);
    s.table().vm.$emit('update:search', 'zzz');
    await flush();
    await s.result(OP, page([]));
    expect(empty().props('heading')).toBe('No reservations match your search');
    await click(s.find('reservation-list-clear').element);
    expect(s.list()).toEqual([{ date_from: '2026-10-15', date_to: '2026-10-15', sort: 'starts_at', limit: 50, offset: 0 }]);
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show([PENDING]);
    expect(s.cells(0)).toEqual(['Ana García', '15/10/2026', '21:00', '+34 600 111 222', '4', '5 (Terrace)', 'Pendiente']);
    expect([s.prop('searchPlaceholder'), s.prop<{ add: string }>('labels').add]).toEqual(['Buscar cliente o teléfono…', 'Nueva reserva']);
  });
});

// RESERVATION-F09 and F13 (hub#862): whoever opens the book tomorrow sees why a reservation was cancelled,
// next to «Cancelled», in the row and when it opens — what the staff typed, as typed, or the book's own
// release of a pending one nobody confirmed (the code `unconfirmed`, translated). Nothing without a reason.
describe('ReservationsPage: why a reservation was cancelled (RESERVATION-F09, F13)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const BY_STAFF = reservationRow({ id: 'r4', status: 'cancelled', cancellation_reason: 'Plans changed' });
  const RELEASED = reservationRow({ id: 'r5', status: 'cancelled', cancellation_reason: 'unconfirmed' });
  const SILENT = reservationRow({ id: 'r6', status: 'cancelled', cancellation_reason: '' });
  /** A stale reason on a reservation that is not cancelled says nothing. */
  const STALE = reservationRow({ id: 'r7', status: 'confirmed', cancellation_reason: 'Plans changed' });
  const reasons = (s: Awaited<ReturnType<typeof setup>>) =>
    s.rows().map((row) => row.find('[data-testid="reservation-list-reason"]'));
  const shown = (s: Awaited<ReturnType<typeof setup>>) => reasons(s).map((found) => (found.exists() ? found.text().trim() : null));
  /** The cells of a row in the table, its first column first. */
  const cellsOf = (row: DOMWrapper<Element>) => row.findAll('th, td.data-table__cell:not(.data-table__cell--expand):not(.data-table__cell--actions)');

  it('says what was typed, as typed, and the book’s release translated, next to «Cancelled»; nothing else', async () => {
    const s = await setup();
    await s.show([BY_STAFF, RELEASED, SILENT, STALE]);
    expect(shown(s)).toEqual([
      en.reservation.list.cancelReason.replace('{reason}', 'Plans changed'),
      en.reservation.list.unconfirmed,
      null,
      null,
    ]);
    // In the Status cell, after the pill: the reason belongs to «Cancelled».
    const status = cellsOf(s.rows()[0])[6];
    expect(status.find('.status-pill').text()).toBe('Cancelled');
    expect(status.find('[data-testid="reservation-list-reason"]').exists()).toBe(true);
  });

  it('on a phone says it under the row too, next to «Cancelled» in its Status', async () => {
    layOutPhone();
    const s = await setup();
    await s.show([BY_STAFF, RELEASED, SILENT]);
    const statuses = [];
    for (const id of ['r4', 'r5', 'r6']) statuses.push((await openRow(s.wrapper, id)).Status);
    expect(statuses).toEqual([
      `Cancelled ${en.reservation.list.cancelReason.replace('{reason}', 'Plans changed')}`,
      `Cancelled ${en.reservation.list.unconfirmed}`,
      'Cancelled',
    ]);
  });

  it('a long reason is shortened at a word, ending in «…», and kept whole in its title (the panel shows it whole)', async () => {
    const long = 'The guest called to say she is ill and will book again next week for six people on the terrace';
    const s = await setup();
    await s.show([reservationRow({ id: 'r8', status: 'cancelled', cancellation_reason: long })]);
    const [reason] = reasons(s);
    const said = en.reservation.list.cancelReason.replace('{reason}', long);
    expect(reason.attributes('title')).toBe(said);
    const shown = reason.text().trim();
    expect(shown.endsWith('…')).toBe(true);
    expect(shown.length).toBeLessThanOrEqual(60);
    expect(said.startsWith(shown.slice(0, -1))).toBe(true);
    expect(said.charAt(shown.length - 1)).toBe(' ');
  });

  it('speaks Spanish: the typed reason stays as typed', async () => {
    const s = await setup({ locale: 'es' });
    await s.show([BY_STAFF, RELEASED]);
    // The Spanish words themselves, not the catalogue read back: a message left in English would pass that.
    expect(shown(s)).toEqual(['Motivo: Plans changed', 'Liberada: nunca se confirmó']);
  });
});

describe('ReservationsPage: the list fills the page', () => {
  itFillsThePage(setup);
});

describe('ReservationsPage: its tab bar', () => {
  itPaintsTheTabsItsSessionOpens(
    () => setup({ session: EMPLOYEE }),
    [['reservations', 'Reservations'], ['waitlist', 'Waitlist']],
  );
});

describe('a whole-number filter (Party)', () => {
  it('its column is a range of whole numbers, so the table reads an end with the thousands of the page’s language', async () => {
    const s = await setup();
    const column = s.prop<Array<{ key: string; filter?: unknown }>>('columns').find((c) => c.key === 'party_size');
    expect(column?.filter).toEqual({ type: 'range', step: 1 });
  });

  it('an end typed with decimals («2,5») is said under its box and not asked for, never dropped unseen', async () => {
    const s = await setup();
    const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
    s.table().vm.$emit('filtersChange', { party_size_from: '2.5', party_size_to: '6' });
    await settle();
    await settle();
    expect(s.prop<Record<string, string> | undefined>('filterErrors')).toEqual({ party_size_from: 'Enter a whole number.' });
    const asked = s.list().at(-1) as Record<string, unknown>;
    expect([asked['party_size_from'], asked['party_size_to']]).toEqual([undefined, 6]);
  });
});
