// Reservations → Waitlist (WORKBOOK «Pantallas · Lista de espera»; RESERVATION-F14 to F16): who waits, in
// the order they were written down — Guest, Date, Pref. time, Phone, Party, Contacted and Status —, search
// and filters, «Add guest»; per row Contacted, Convert (a full slot asks first: «Convert anyway») and
// Remove (asks first). Empty: «Waitlist is empty.».
import { ConfirmDialog, DataTable, EmptyState } from '@erplora/ui/components';
import { toastError, toastSuccess } from '@erplora/ui/shell';
import { columnHeaders, openRow, rowCells } from '@erplora/ui/testing/data-table';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { itFillsThePage } from '../__tests__/list-fills-the-page';
import { flush, type MountOptions, mountReservation, page } from '../__tests__/mount-reservation';
import { entryRow, reservationRow } from '../__tests__/rows';
import WaitlistFormModal from '../components/WaitlistFormModal.vue';
import WaitlistPage from './WaitlistPage.vue';
import { rowButtonNames } from '../../../../base/frontend/__tests__/mount-base';
import { layOutPhone, layOutTables } from '../../../../frontend/testing/table-box';

const OP = 'reservation.waitlist.list';
const WAITING = entryRow();
const CONTACTED = entryRow({ id: 'w2', guest_name: '', is_contacted: true, preferred_time: '21:30:00' });
const CONVERTED = entryRow({ id: 'w3', guest_name: 'Pepa', is_converted: true, reservation_id: 'r9' });

async function setup(options: MountOptions = {}) {
  const m = await mountReservation(WaitlistPage, { path: '/reservation/waitlist', ...options });
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const rows = () => m.wrapper.findAll('[data-testid="reservation-waitlist-row"]');
  const cells = (i: number) => rowCells(m.wrapper, rows()[i].attributes('data-id')!);
  const action = (actionId: string, row: unknown) => {
    table().vm.$emit('action', { actionId, row });
    return flush();
  };
  const visible = (row: unknown) =>
    prop<Array<{ id: string; hidden?: (r: unknown) => boolean }>>('actions')
      .filter((a) => !a.hidden?.(row))
      .map((a) => a.id);
  const dialog = (testid: string) => m.wrapper.findAllComponents(ConfirmDialog).find((d) => d.props('testid') === testid)!;
  return { ...m, table, prop, rows, cells, action, visible, dialog, list: () => m.params(OP) };
}

describe('WaitlistPage: whom an action is for', () => {
  it('each row action tells a screen reader whose entry it is, its short words first', async () => {
    const s = await setup();
    await s.result(OP, page([WAITING, CONVERTED]));
    expect(['w1', 'w3'].map((id) => rowButtonNames(s.wrapper.element, `reservation-waitlist-row-${id}`))).toEqual([
      { contact: 'Contacted: Luis Pérez', convert: 'Convert: Luis Pérez' },
      { remove: 'Remove: Pepa' },
    ]);
  });
});

describe('WaitlistPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(new Date('2026-10-15T10:00:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('left open past midnight, writes down the next guest for the new day', async () => {
    const s = await setup();
    const day = () => s.wrapper.findComponent(WaitlistFormModal).props('day');
    expect(day()).toBe('2026-10-15');
    vi.setSystemTime(new Date('2026-10-15T21:59:30Z'));
    vi.advanceTimersByTime(60_000);
    await flush();
    expect(day()).toBe('2026-10-16');
  });

  it("adds a guest on the business's today, not the deployment's (hub#687)", async () => {
    // 23:30 in the Canaries, already the next day in Madrid.
    vi.setSystemTime(new Date('2026-11-02T23:30:00Z'));
    const s = await setup();
    await s.result('reservation.settings.get', { timezone: 'Atlantic/Canary' });
    const form = s.wrapper.findComponent(WaitlistFormModal as unknown as Component);
    expect((form.props() as Record<string, unknown>).day).toBe('2026-11-02');
  });

  it('lists who waits in the order they were written down', async () => {
    const s = await setup();
    expect(s.list()).toEqual([{ sort: 'position', limit: 50, offset: 0 }]);
    await s.result(OP, page([WAITING, CONTACTED, CONVERTED]));
    expect(s.prop<Array<{ key: string; label: string }>>('columns').map((c) => [c.key, c.label])).toEqual([
      ['guest_name', 'Guest'],
      ['date', 'Date'],
      ['preferred_time', 'Pref. time'],
      ['guest_phone', 'Phone'],
      ['party_size', 'Party'],
      ['is_contacted', 'Contacted'],
      ['is_converted', 'Status'],
    ]);
    expect(s.cells(0)).toEqual(['Luis Pérez', '10/15/2026', '9:00 PM', '+34 600 333 444', '2', 'No', 'Waiting']);
    expect(s.cells(1)).toEqual(['Deleted customer', '10/15/2026', '9:30 PM', '+34 600 333 444', '2', 'Yes', 'Waiting']);
    expect(s.cells(2)[6]).toBe('Converted');
    expect([s.prop('searchPlaceholder'), s.prop<{ add: string }>('labels').add]).toEqual(['Search guest or phone…', 'Add guest']);
  });

  it('paints the guest’s phone as Customers does, in the list and, on a phone, when the row opens (+34 600 333 444)', async () => {
    const JOHN = entryRow({ id: 'w4', guest_name: 'John Smith', guest_phone: '+447911123456' });
    const s = await setup();
    await s.result(OP, page([WAITING, JOHN]));
    expect([s.cells(0)[3], s.cells(1)[3]]).toEqual(['+34 600 333 444', '+44 791 112 3456']);
    layOutPhone();
    const phone = await setup();
    await phone.result(OP, page([WAITING, JOHN]));
    expect([(await openRow(phone.wrapper, 'w1')).Phone, (await openRow(phone.wrapper, 'w4')).Phone]).toEqual(['+34 600 333 444', '+44 791 112 3456']);
  });

  it('on a phone keeps the guest, the time and the row’s actions; a wider box gives the party, the contact and the status next', async () => {
    layOutPhone();
    const phone = await setup();
    await phone.result(OP, page([WAITING]));
    expect(columnHeaders(phone.wrapper)).toEqual(['Guest', 'Pref. time']);
    expect(Object.keys(await openRow(phone.wrapper, 'w1'))).toEqual(['Date', 'Phone', 'Party', 'Contacted', 'Status']);
    vi.restoreAllMocks();
    layOutTables(620);
    const wider = await setup();
    await wider.result(OP, page([WAITING]));
    expect(columnHeaders(wider.wrapper)).toEqual(['Guest', 'Pref. time', 'Party', 'Contacted', 'Status']);
  });

  it('searches and filters on the server', async () => {
    const s = await setup();
    await s.result(OP, page([WAITING]));
    s.table().vm.$emit('update:search', 'luis');
    s.table().vm.$emit('filtersChange', { is_contacted: 'false', is_converted: 'false', date: '2026-10-15' });
    await flush();
    expect(s.list()).toEqual([
      { search: 'luis', is_contacted: false, is_converted: false, date_from: '2026-10-15', date_to: '2026-10-15', sort: 'position', limit: 50, offset: 0 },
    ]);
  });

  it('offers Contacted until called, Convert until converted, and Remove', async () => {
    const s = await setup();
    await s.result(OP, page([WAITING]));
    expect(s.visible(WAITING)).toEqual(['contact', 'convert', 'remove']);
    expect(s.visible(CONTACTED)).toEqual(['convert', 'remove']);
    expect(s.visible(CONVERTED)).toEqual(['remove']);
  });

  it('marks contacted and converts at once; a full slot asks before converting anyway', async () => {
    const s = await setup();
    await s.result(OP, page([WAITING]));
    s.answer(200, { ...WAITING, is_contacted: true });
    await s.action('contact', WAITING);
    const message = 'That time slot is fully booked for that date.';
    s.answer(409, { error: { code: 'reservation.no_capacity', message, fields: { time: message, overbook: 'Send overbook as true.' } } });
    await s.action('convert', WAITING);
    await flush();
    expect([s.dialog('reservation-waitlist-overbook').props('open'), s.dialog('reservation-waitlist-overbook').props('confirmLabel')]).toEqual([
      true,
      'Convert anyway',
    ]);
    s.answer(200, { entry: { ...WAITING, is_converted: true, reservation_id: 'r1' }, reservation: reservationRow() });
    s.dialog('reservation-waitlist-overbook').vm.$emit('confirm');
    await flush();
    await flush();
    expect(s.sent().map((call) => [call.path, call.body])).toEqual([
      ['/api/reservation/waitlist/update', { id: 'w1', is_contacted: true }],
      ['/api/reservation/waitlist/convert', { id: 'w1', overbook: false }],
      ['/api/reservation/waitlist/convert', { id: 'w1', overbook: true }],
    ]);
    expect(toastSuccess).toHaveBeenCalledOnce();
    expect(toastSuccess).toHaveBeenCalledWith('Ana García now has a reservation on Thursday, October 15 · 9:00 PM.');
    expect(s.find('reservation-waitlist-outcome').exists()).toBe(false);
  });

  it('a full slot the server does not let overbook is said in a toast, which leaves the list where it is', async () => {
    const s = await setup();
    await s.result(OP, page([WAITING]));
    s.answer(409, { error: { code: 'reservation.no_capacity', message: 'That time slot is fully booked for that date.' } });
    await s.action('convert', WAITING);
    await flush();
    expect(s.dialog('reservation-waitlist-overbook').props('open')).toBe(false);
    expect(toastError).toHaveBeenCalledWith('That time slot is fully booked for that date.');
    expect(s.find('reservation-waitlist-page-error').exists()).toBe(false);
  });

  it('a refused «Contacted» says why in a toast, which leaves the list where it is', async () => {
    const s = await setup();
    await s.result(OP, page([WAITING]));
    s.answer(404, { error: { code: 'reservation.waitlist_not_found', message: 'That waitlist entry no longer exists.' } });
    await s.action('contact', WAITING);
    await flush();
    expect(toastError).toHaveBeenCalledWith('That waitlist entry no longer exists.');
    expect(s.find('reservation-waitlist-page-error').exists()).toBe(false);
  });

  it('removing asks first', async () => {
    const s = await setup();
    await s.result(OP, page([WAITING]));
    await s.action('remove', WAITING);
    const remove = s.dialog('reservation-waitlist-remove');
    expect([remove.props('open'), remove.props('message')]).toEqual([true, 'Luis Pérez · Thursday, October 15 · 9:00 PM.']);
    s.answer(200, { id: 'w1' });
    remove.vm.$emit('confirm');
    await flush();
    expect(s.sent().at(-1)).toMatchObject({ path: '/api/reservation/waitlist/delete', body: { id: 'w1' } });
  });

  it('«Add guest» opens the form on today; an empty list says so', async () => {
    const s = await setup();
    await s.result(OP, page([]));
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('Waitlist is empty.');
    s.table().vm.$emit('add');
    await flush();
    const form = s.wrapper.findComponent(WaitlistFormModal);
    expect([form.props('open'), form.props('day')]).toEqual([true, '2026-10-15']);
  });

  it('a search or a filter that finds no one says that no one matches, not that the waitlist is empty', async () => {
    const s = await setup();
    await s.result(OP, page([WAITING]));
    s.table().vm.$emit('update:search', 'nadie');
    await flush();
    await s.result(OP, page([]));
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No one on the waitlist matches your search or filters.');
    s.table().vm.$emit('update:search', '');
    s.table().vm.$emit('filtersChange', { is_converted: 'true' });
    await flush();
    await s.result(OP, page([]));
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No one on the waitlist matches your search or filters.');
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.result(OP, page([WAITING]));
    expect(s.cells(0)).toEqual(['Luis Pérez', '15/10/2026', '21:00', '+34 600 333 444', '2', 'No', 'En espera']);
    expect(s.prop<{ add: string }>('labels').add).toBe('Añadir cliente');
  });

  it('in Spanish, the converted notice writes the weekday in lower case inside its sentence (hub#2275)', async () => {
    const s = await setup({ locale: 'es' });
    await s.result(OP, page([WAITING]));
    s.answer(200, { entry: { ...WAITING, is_converted: true, reservation_id: 'r1' }, reservation: reservationRow() });
    await s.action('convert', WAITING);
    await flush();
    expect(toastSuccess).toHaveBeenCalledWith('Ana García ya tiene reserva el jueves, 15 de octubre · 21:00.');
  });
});

describe('WaitlistPage: the list fills the page', () => {
  itFillsThePage(setup);
});
