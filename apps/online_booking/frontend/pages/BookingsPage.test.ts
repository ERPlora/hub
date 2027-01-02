// Online booking → Bookings (WORKBOOK «Reservas»; ONLINE_BOOKING-F02 to F06, F08): the live
// `online_booking.booking.list` in a server-side DataTable — Customer (with her phone), No., Service,
// Professional, Date, Time, Status and Booked —, the newest first, «Search customer or phone…»,
// column filters, 50 a page. Per row Confirm, Complete, No-show, Cancel (with its dialog and
// reason) and Delete (with its confirmation, only for who may delete), greyed out when the state does not
// allow them (the diary's rules). Changes come back through the stream.
import { ConfirmDialog, DataTable, EmptyState } from '@erplora/ui/components';
import { AppPage, toastError, toastSuccess } from '@erplora/ui/shell';
import { columnHeaders, openRow, rowCells } from '@erplora/ui/testing/data-table';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { booking } from '../__tests__/booking';
import type { BookingRow } from '../../../../frontend/generated/operation-types/online_booking';
import { withFirstEntries } from '../../../../base/frontend/__tests__/app-menu';
import {
  click,
  EMPLOYEE,
  flush,
  itPaintsTheTabsItsSessionOpens,
  MANAGER,
  mountOnlineBooking,
  type MountOptions,
  OWNER,
  page,
  settle,
  WITHOUT_CONTACT,
} from '../__tests__/mount-online-booking';
import CancelDialog from '../components/CancelDialog.vue';
import BookingsPage from './BookingsPage.vue';
import { listFillProblems } from '../../../../frontend/testing/list-fill';
import { layOutPhone } from '../../../../frontend/testing/table-box';

const OP = 'online_booking.booking.list';
const ROWS = [booking('b1'), booking('b2', { number: 'APT-20300305-0002', status: 'confirmed', customer_name: '', customer_phone: '' })];

async function setup(options: MountOptions = {}) {
  const m = await mountOnlineBooking(BookingsPage, { path: '/online_booking/bookings', ...options });
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const rows = () => m.wrapper.findAll('[data-testid="ob-bookings-row"]');
  const cells = (i: number) => rowCells(m.wrapper, rows()[i].attributes('data-id') ?? '');
  const actions = () => prop<Array<{ id: string; disabled?: (r: BookingRow) => boolean }>>('actions');
  const enabled = (row: BookingRow) => actions().filter((a) => !a.disabled?.(row)).map((a) => a.id);
  return { ...m, table, prop, rows, cells, actions, enabled, list: () => m.params(OP), show: (data: unknown) => m.result(OP, data) };
}

/** The list with the cancelling dialog of its second booking open. */
async function askingToCancel() {
  const s = await setup();
  await s.show(page(ROWS));
  s.table().vm.$emit('action', { actionId: 'cancel', row: ROWS[1] });
  await settle();
  return s;
}

/** The table's box on a 390 px phone: the page's 16 px padding each side and the table's border. */

describe('BookingsPage', () => {
  it('follows the online bookings, the newest first, 50 from the first', async () => {
    const s = await setup();
    expect(s.list()).toEqual([{ sort: 'booked_at', dir: 'desc', limit: 50, offset: 0 }]);
    await s.show(page(ROWS));
    expect(s.table().props()).toMatchObject({ serverSide: true, searchable: true, testid: 'ob-bookings', total: 2 });
    expect(s.prop('searchPlaceholder')).toBe('Search customer or phone…');
    expect(s.prop('addable')).toBe(false);
    const shell = s.wrapper.findComponent(AppPage);
    expect(shell.props('title')).toBe('Online booking');
    expect((shell.props('tabs') as Array<{ id: string }>).map((t) => t.id)).toEqual(['bookings', 'settings']);
  });

  it('paints Customer with her phone, No., Service, Professional, Date, Time, Status and Booked', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    expect(s.prop<Array<{ key: string; label: string }>>('columns').map((c) => [c.key, c.label])).toEqual([
      ['customer_name', 'Customer'],
      // Only the file writes it: the cell paints it under the customer (hub#4939).
      ['customer_phone', 'Phone'],
      ['number', 'No.'],
      ['service_names', 'Service'],
      ['staff_name', 'Professional'],
      ['start', 'Date'],
      ['time', 'Time'],
      ['status', 'Status'],
      ['booked_at', 'Booked'],
    ]);
    const first = s.cells(0);
    expect(first).toEqual([
      expect.stringMatching(/Lucía Pérez\s*\+34 600 111 222/),
      'APT-20300305-0001',
      'Haircut',
      'Ana López',
      'Mar 5, 2030',
      '10:00 AM',
      'Pending',
      'Mar 4, 2030 · 8:00 AM',
    ]);
    expect(s.cells(1)[0]).toBe('Deleted customer');
  });

  it('never cuts the day of the booking, when it was booked nor its services with «…»: the table keeps them whole or puts them under the row', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    const whole = (key: string) => s.rows()[0].find(`[data-column="${key}"]`).classes().includes('data-table__cell--whole');
    expect([whole('start'), whole('booked_at'), whole('service_names')]).toEqual([true, true, true]);
  });

  it('names a booking by its number and its customer: «Confirm: APT-20300305-0001 · Lucía Pérez»', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    expect(s.rows()[0].find('ion-button').attributes('aria-label')).toBe('Confirm: APT-20300305-0001 · Lucía Pérez');
  });

  describe('on a phone', () => {
    afterEach(() => vi.restoreAllMocks());

    it('whoever only reads the bookings keeps the customer, the day and the time; the rest waits under the row', async () => {
      layOutPhone();
      const s = await setup({ session: EMPLOYEE });
      await s.show(page(ROWS));
      expect(columnHeaders(s.wrapper)).toEqual(['Customer', 'Date', 'Time']);
      expect(await openRow(s.wrapper, 'b1')).toMatchObject({ 'No.': 'APT-20300305-0001', Status: 'Pending' });
    });
  });

  it('promises the phone in its search only to whoever sees the customers\' contact details', async () => {
    const s = await setup({ session: WITHOUT_CONTACT });
    await s.show(page([booking('b1', { customer_phone: null, customer_email: null })]));
    expect(s.prop('searchPlaceholder')).toBe('Search customer, service…');
    expect(s.wrapper.find('.ob-customer').text()).toBe('Lucía Pérez');
  });

  it('gives a customer\'s whole name in its tooltip, where a narrow column ends it in «…»', async () => {
    const s = await setup();
    await s.show(page([booking('b1', { customer_name: 'Inés Martínez de la Fuente' })]));
    expect(s.wrapper.find('[data-testid=ob-bookings-customer-name]').attributes('title')).toBe('Inés Martínez de la Fuente');
  });

  it('filters by column, a day as its first and last day, and searches and sorts on the server', async () => {
    const s = await setup();
    s.table().vm.$emit('filtersChange', {
      number: '3',
      customer_name: 'luc',
      service: 'cut',
      staff_name: 'ana',
      date: '2030-03-05',
      status: 'pending',
    });
    await flush();
    expect(s.list()).toEqual([
      {
        number: '3',
        customer_name: 'luc',
        service: 'cut',
        staff_name: 'ana',
        date_from: '2030-03-05',
        date_to: '2030-03-05',
        status: 'pending',
        sort: 'booked_at',
        dir: 'desc',
        limit: 50,
        offset: 0,
      },
    ]);
    s.table().vm.$emit('filtersChange', {});
    s.table().vm.$emit('sortChange', { sort: 'start', dir: 'asc' });
    s.table().vm.$emit('update:search', 'lucia');
    await flush();
    expect(s.list()).toEqual([{ search: 'lucia', sort: 'start', dir: 'asc', limit: 50, offset: 0 }]);
  });

  it('searches at most the 100 characters the server takes', async () => {
    const s = await setup();
    s.table().vm.$emit('update:search', 'x'.repeat(150));
    await flush();
    expect(s.list()).toEqual([{ search: 'x'.repeat(100), sort: 'booked_at', dir: 'desc', limit: 50, offset: 0 }]);
  });

  it('says there are no online bookings yet, or that none matches', async () => {
    const s = await setup();
    await s.show(page([]));
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No online bookings yet.');
    s.table().vm.$emit('update:search', 'zz');
    await flush();
    await s.result(OP, page([]), { search: 'zz' });
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No booking matches the search.');
  });

  it('greys out what the state does not allow, and offers each person what they may do', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    expect(s.actions().map((a) => a.id)).toEqual(['confirm', 'complete', 'no_show', 'cancel', 'delete']);
    // A confirmed booking whose time has not come: No-show is offered too, and the server says why not.
    expect(s.enabled(ROWS[1])).toEqual(['complete', 'no_show', 'cancel', 'delete']);
    const manager = await setup({ session: MANAGER });
    expect(manager.actions().map((a) => a.id)).toEqual(['confirm', 'complete', 'no_show', 'cancel']);
    expect((manager.wrapper.findComponent(AppPage).props('tabs') as Array<{ id: string }>).map((t) => t.id)).toEqual(['bookings']);
    const employee = await setup({ session: EMPLOYEE });
    expect(employee.actions()).toEqual([]);
  });

  it('keeps the column filters behind the toolbar funnel, like the old inbox, not in a row above the list', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    expect(s.wrapper.find('[data-testid="ob-bookings-filters-toggle"]').exists()).toBe(true);
  });

  it('the row opens nothing: the inbox has only its state actions, no second path', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    expect(s.prop('rowClickable')).toBeFalsy();
    await s.rows()[0].trigger('click');
    expect(s.table().emitted('rowClick')).toBeUndefined();
    expect(s.wrapper.findComponent(CancelDialog).props('open')).toBe(false);
  });

  it('confirms, completes and marks a no-show through the inbox, and says why it could not', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    s.answer(200, { ...ROWS[0], status: 'confirmed' });
    s.table().vm.$emit('action', { actionId: 'confirm', row: ROWS[0] });
    await settle();
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/online_booking/bookings/confirm', query: {}, body: { id: 'b1' } }]);
    s.answer(409, { error: { code: 'appointment.no_show_too_early', message: 'It is not the appointment’s time yet.' } });
    s.table().vm.$emit('action', { actionId: 'no_show', row: ROWS[1] });
    await settle();
    expect(toastError).toHaveBeenCalledWith('It is not the appointment’s time yet.');
    expect(toastSuccess).toHaveBeenCalledTimes(1);
    expect(s.wrapper.find('[data-testid="ob-bookings-row-error"]').exists()).toBe(false);
  });

  it('cancelling opens its dialog for that booking', async () => {
    const s = await askingToCancel();
    const dialog = s.wrapper.findComponent(CancelDialog);
    expect([dialog.props('open'), dialog.props('booking')]).toEqual([true, ROWS[1]]);
  });

  // On a phone the row folds «Status» away, so the row alone does not show what a tap did.
  describe.each([['folded', false], ['unfolded', true]])('with the row %s on a phone', (_, unfolded) => {
    afterEach(() => vi.restoreAllMocks());

    async function onPhone() {
      layOutPhone();
      const s = await setup();
      await s.show(page(ROWS));
      expect(columnHeaders(s.wrapper)).not.toContain('Status');
      if (unfolded) await openRow(s.wrapper, 'b1');
      return s;
    }

    it.each([
      ['confirm', 'confirmed', "Lucía Pérez's appointment: Confirmed."],
      ['complete', 'completed', "Lucía Pérez's appointment: Completed."],
      ['no_show', 'no_show', "Lucía Pérez's appointment: No-show."],
    ] as const)('%s says whose booking it was and the state the server left it in', async (actionId, status, said) => {
      const s = await onPhone();
      s.answer(200, { ...ROWS[0], status });
      s.table().vm.$emit('action', { actionId, row: ROWS[0] });
      await settle();
      expect(toastSuccess).toHaveBeenLastCalledWith(said, { id: 'ob-bookings-outcome' });
    });

    it('cancel says it once its dialog has cancelled, not before', async () => {
      const s = await onPhone();
      s.table().vm.$emit('action', { actionId: 'cancel', row: ROWS[0] });
      await settle();
      expect(toastSuccess).not.toHaveBeenCalled();
      s.answer(200, { ...ROWS[0], status: 'cancelled' });
      await click(s.inDoc('ob-cancel-submit'));
      expect(toastSuccess).toHaveBeenLastCalledWith("Lucía Pérez's appointment: Cancelled.", { id: 'ob-bookings-outcome' });
    });
  });

  it('a refused cancellation stays in its dialog, and nothing is said to be done', async () => {
    const s = await askingToCancel();
    s.answer(409, { error: { code: 'appointment.cannot_cancel', message: 'It can no longer be cancelled.' } });
    await click(s.inDoc('ob-cancel-submit'));
    expect(s.inDoc('ob-cancel-error')?.textContent).toContain('It can no longer be cancelled.');
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('deleting asks first and deletes on confirming', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    s.table().vm.$emit('action', { actionId: 'delete', row: ROWS[0] });
    await settle();
    const confirm = s.wrapper.findComponent(ConfirmDialog);
    expect(confirm.props('open')).toBe(true);
    expect(confirm.props('message')).toBe('Delete booking APT-20300305-0001? It is better to cancel it, which keeps its history.');
    s.answer(200, { id: 'b1', deleted: true });
    confirm.vm.$emit('confirm');
    await settle();
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/online_booking/bookings/delete', query: {}, body: { id: 'b1' } }]);
    expect(s.wrapper.findComponent(ConfirmDialog).props('open')).toBe(false);
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show(page(ROWS));
    expect(s.prop<Array<{ label: string }>>('columns').map((c) => c.label)).toEqual([
      'Cliente',
      'Teléfono',
      'Nº',
      'Servicio',
      'Profesional',
      'Fecha',
      'Hora',
      'Estado',
      'Reservada',
    ]);
    expect(s.cells(0)[6]).toBe('Pendiente');
    s.answer(200, { ...ROWS[0], status: 'confirmed' });
    s.table().vm.$emit('action', { actionId: 'confirm', row: ROWS[0] });
    await settle();
    expect(toastSuccess).toHaveBeenLastCalledWith('Cita de Lucía Pérez: Confirmada.', { id: 'ob-bookings-outcome' });
  });
});

describe('BookingsPage: the list fills the page', () => {
  it('AppPage `fill` and its DataTable `fill`, only stacks between them: from the topbar to the tabbar', async () => {
    const s = await setup();
    expect(listFillProblems(s.wrapper)).toEqual([]);
  });
});

describe('BookingsPage: its tab bar', () => {
  itPaintsTheTabsItsSessionOpens(() => setup({ session: withFirstEntries(OWNER, 1) }), [['bookings', 'Bookings']]);
});
