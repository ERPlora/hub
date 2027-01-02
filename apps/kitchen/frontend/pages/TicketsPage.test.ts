// Kitchen → Tickets (WORKBOOK «Pantallas · Comandas»; KITCHEN-F21 to F23): every ticket, newest first, 50 a
// page: Ticket (its short number and destination), Type, Priority, Status, Dishes, Total and Sent; «Search
// ticket or destination…», filters by type, priority and status. Row actions only for
// whoever may and only when the status allows: Fire, Ready, Served, Recall, Reprint and Cancel (asks
// first, with an optional reason). A row opens its detail; «New ticket» opens the form.
import { ConfirmDialog, DataTable } from '@erplora/ui/components';
import { toastError, toastSuccess, toastWarning } from '@erplora/ui/shell';
import { columnHeaders, openRow, rowCells } from '@erplora/ui/testing/data-table';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { expectClosedBeforeLeaving } from '../../../../base/frontend/__tests__/window-leaves';
import { business, NOW, POLISH, row, SETTINGS } from '../__tests__/kitchen';
import {
  EMPLOYEE,
  flush,
  ionValue,
  itPaintsTheTabsItsSessionOpens,
  mountKitchen,
  type MountOptions,
  page,
  settle,
} from '../__tests__/mount-kitchen';
import TicketDetailModal from '../components/TicketDetailModal.vue';
import TicketFormModal from '../components/TicketFormModal.vue';
import type { TicketRowOut } from '../../../../frontend/generated/operation-types/kitchen';
import TicketsPage from './TicketsPage.vue';
import { listFillProblems } from '../../../../frontend/testing/list-fill';
import { layOutTables, PHONE_BOX_PX } from '../../../../frontend/testing/table-box';

const OP = 'kitchen.ticket.list';
const PENDING = row('t1');
const READY = row('t2', { number: '20261014-0013', short_number: '0013', status: 'ready', label: 'Table 9' });
const SERVED = row('t3', { number: '20261014-0010', short_number: '0010', status: 'served' });
const CANCELLED = row('t4', { number: '20261014-0009', short_number: '0009', status: 'cancelled' });

async function setup(options: MountOptions = {}) {
  const m = await mountKitchen(TicketsPage, { path: '/kitchen/tickets', ...options });
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const show = async (rows: TicketRowOut[], owner = business()) => {
    await m.result('kitchen.settings.get', SETTINGS);
    await m.result('base.business.get', owner);
    await m.result(OP, page(rows));
  };
  const actionsFor = (r: TicketRowOut) =>
    prop<Array<{ id: string; hidden?: (row: TicketRowOut) => boolean }>>('actions')
      .filter((a) => !a.hidden?.(r))
      .map((a) => a.id);
  const action = async (actionId: string, r: unknown) => {
    table().vm.$emit('action', { actionId, row: r });
    await settle();
  };
  return { ...m, table, prop, show, actionsFor, action };
}

describe('TicketsPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  it('lists the tickets newest first, 50 a page, each named by its short number and destination', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ sort: '-received_at', limit: 50, offset: 0 }]);
    await s.show([READY, PENDING, SERVED, row('t4', { short_number: '0014', label: '' })]);
    expect(columnHeaders(s.wrapper)).toEqual(['Ticket', 'Type', 'Priority', 'Status', 'Dishes', 'Total', 'Sent']);
    expect(rowCells(s.wrapper, 't2').slice(0, 6)).toEqual(['#0013 Table 9', 'Dine in', 'Normal', 'Ready', '2 dishes', '€24.50']);
    expect(rowCells(s.wrapper, 't4')[0]).toBe('#0014');
    expect(s.prop('searchPlaceholder')).toBe('Search ticket or destination…');
  });

  it('the Total is in the business’s currency: a business in Poland reads zlotys, never euros', async () => {
    const s = await setup();
    await s.show([READY], business(POLISH));
    const total = s.prop<Array<{ key: string; format: (v: unknown, r: TicketRowOut) => string }>>('columns').find((c) => c.key === 'total')!;
    expect(total.format(READY.total, READY)).toBe('zł\u00a024.50');
    expect(s.wrapper.text()).toContain('zł\u00a024.50');
    expect(s.wrapper.text()).not.toContain('€');
  });

  it('until the business answers, the Total is a dash, never in euros', async () => {
    const s = await setup();
    await s.result('kitchen.settings.get', SETTINGS);
    await s.result(OP, page([READY]));
    expect(s.wrapper.text()).toContain('—');
    expect(s.wrapper.text()).not.toContain('€');
  });

  it('searches and filters on the server', async () => {
    const s = await setup();
    await s.show([PENDING]);
    s.table().vm.$emit('update:search', 'table');
    s.table().vm.$emit('filtersChange', { status: 'ready', priority: 'rush' });
    await flush();
    await s.reopen();
    expect(s.params(OP)).toEqual([{ search: 'table', sort: '-received_at', status: 'ready', priority: 'rush', limit: 50, offset: 0 }]);
  });

  it('25 a page asks the server for 25', async () => {
    const s = await setup();
    await s.show([PENDING]);
    s.table().vm.$emit('pageSizeChange', 25);
    await flush();
    await s.reopen();
    expect(s.params(OP)).toEqual([{ sort: '-received_at', limit: 25, offset: 0 }]);
  });

  it('type, priority and status filter by a list of their words, never by typing', async () => {
    const s = await setup();
    await s.show([PENDING]);
    const filters = s
      .prop<Array<{ key: string; filter?: { type: string; options?: Array<{ label: string }> } }>>('columns')
      .filter((c) => c.filter)
      .map((c) => [c.key, c.filter!.type, c.filter!.options?.map((o) => o.label)]);
    expect(filters).toEqual([
      ['order_type', 'select', ['Dine in', 'Takeaway', 'Delivery']],
      ['priority', 'select', ['Normal', 'Rush', 'VIP']],
      ['status', 'select', ['To prepare', 'Preparing', 'Ready', 'Served', 'Cancelled']],
    ]);
  });

  it('a ticket made on page 2 is seen: the list goes back to the first page', async () => {
    const s = await setup();
    await s.show([PENDING]);
    s.table().vm.$emit('pageChange', 1);
    await flush();
    await s.reopen();
    expect(s.params(OP)).toEqual([{ sort: '-received_at', limit: 50, offset: 50 }]);
    s.wrapper.findComponent(TicketFormModal).vm.$emit('saved', PENDING);
    await flush();
    await s.reopen();
    expect(s.params(OP)).toEqual([{ sort: '-received_at', limit: 50, offset: 0 }]);
  });

  it('offers only the steps the status allows', async () => {
    const s = await setup();
    await s.show([PENDING, READY, SERVED, CANCELLED]);
    expect(s.actionsFor(PENDING)).toEqual(['detail', 'start', 'ready', 'reprint', 'cancel']);
    expect(s.actionsFor(READY)).toEqual(['detail', 'serve', 'recall', 'reprint', 'cancel']);
    expect(s.actionsFor(SERVED)).toEqual(['detail', 'reprint']);
    expect(s.actionsFor(CANCELLED)).toEqual(['detail']);
  });

  it('a cook moves tickets but neither cancels nor creates without the permission', async () => {
    const s = await setup({ session: { ...EMPLOYEE, permissions: EMPLOYEE.permissions.filter((p) => p !== 'kitchen.add_ticket') } });
    await s.show([PENDING]);
    expect(s.actionsFor(PENDING)).toEqual(['detail', 'start', 'ready', 'reprint']);
    expect(s.prop('primaryAction')).toBeUndefined();
  });

  it('runs a step and says why a refused one failed in a toast, which leaves the list where it is', async () => {
    const s = await setup();
    await s.show([PENDING]);
    s.answer(200, { ...PENDING, status: 'preparing' });
    await s.action('start', PENDING);
    expect(s.sent().map((call) => [call.path, call.body])).toEqual([['/api/kitchen/tickets/start', { ticket_id: 't1' }]]);
    s.answer(409, { error: { code: 'kitchen.invalid_transition', message: 'That kitchen ticket is no longer in the state this action requires.' } });
    await s.action('ready', PENDING);
    expect(toastError).toHaveBeenCalledWith('That kitchen ticket is no longer in the state this action requires.');
    expect(s.find('kitchen-tickets-action-error').exists()).toBe(false);
  });

  it('reprints and says where the copy went in a toast, which leaves the list where it is', async () => {
    const s = await setup();
    await s.show([PENDING]);
    s.answer(200, { ...PENDING, printer: 'Kitchen', waits_for_device: false });
    await s.action('reprint', PENDING);
    expect(toastSuccess).toHaveBeenCalledExactlyOnceWith('Sent to Kitchen.');
    expect(s.find('kitchen-tickets-reprinted').exists()).toBe(false);
  });

  it('a copy no device prints now: the toast says it waits in that printer\'s queue, never «Sent to»', async () => {
    const s = await setup();
    await s.show([PENDING]);
    s.answer(200, { ...PENDING, printer: 'Kitchen', waits_for_device: true });
    await s.action('reprint', PENDING);
    expect(toastWarning).toHaveBeenCalledExactlyOnceWith(
      "In Kitchen's queue, but no device is printing now: it comes out once the one next to that printer is on and set up in Printing › Devices.",
    );
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('cancels after asking, with the reason given', async () => {
    const s = await setup();
    await s.show([PENDING]);
    await s.action('cancel', PENDING);
    const dialog = s.wrapper.findAllComponents(ConfirmDialog).find((d) => d.props('testid') === 'kitchen-tickets-cancel');
    expect(dialog?.props('title')).toBe('Cancel ticket 20261014-0012?');
    await ionValue(s.inDoc('kitchen-tickets-cancel-reason'), 'Guest left', 'ionInput');
    s.answer(200, { ...PENDING, status: 'cancelled' });
    dialog!.vm.$emit('confirm');
    await settle();
    expect(s.sent().map((call) => [call.path, call.body])).toEqual([['/api/kitchen/tickets/cancel', { ticket_id: 't1', reason: 'Guest left' }]]);
  });

  it('opens a ticket’s detail and the form of a new one', async () => {
    const s = await setup();
    await s.show([PENDING]);
    s.table().vm.$emit('rowClick', PENDING);
    await settle();
    expect(s.wrapper.findComponent(TicketDetailModal).props('ticketId')).toBe('t1');
    s.table().vm.$emit('primaryAction');
    await settle();
    expect(s.wrapper.findComponent(TicketFormModal).props()).toMatchObject({ open: true, defaultType: 'dine_in' });
  });

  it('a ticket’s detail is out of the page while closed, and leaves only once its window has closed', async () => {
    const s = await setup();
    await s.show([PENDING]);
    expect(s.wrapper.findComponent(TicketDetailModal).exists()).toBe(false);
    s.table().vm.$emit('rowClick', PENDING);
    await settle();
    await expectClosedBeforeLeaving(s.wrapper, TicketDetailModal, () => s.wrapper.get('[data-testid="kitchen-ticket-detail-close"]').trigger('click'));
  });

  it('says it is empty with the old words', async () => {
    const s = await setup();
    await s.show([]);
    expect(s.find('kitchen-tickets-empty').text()).toContain('No tickets.');
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show([PENDING]);
    expect(s.prop('searchPlaceholder')).toBe('Buscar comanda o destino…');
    expect(s.wrapper.text()).toContain('Por preparar');
  });
});

describe('TicketsPage: the list fills the page', () => {
  it('AppPage `fill` and its DataTable `fill`, only stacks between them: from the topbar to the tabbar', async () => {
    const s = await setup();
    expect(listFillProblems(s.wrapper)).toEqual([]);
  });
});

// On a phone the row keeps the ticket and its actions, and opens with every other datum; a wider box gives the
// status and when it was sent first, then the priority (KITCHEN-F21).
describe('TicketsPage: what stays in the row as the screen narrows', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  async function shownAt(width: number, locale: 'en' | 'es' = 'en') {
    layOutTables(width);
    const s = await setup({ locale });
    await s.show([READY]);
    return s;
  }

  it('a phone keeps the ticket and its status, and its arrow opens the rest, each datum under its column’s name', async () => {
    const s = await shownAt(PHONE_BOX_PX);
    expect(columnHeaders(s.wrapper)).toEqual(['Ticket', 'Status']);
    expect(Object.entries(await openRow(s.wrapper, 't2')).slice(0, 4)).toEqual([
      ['Type', 'Dine in'],
      ['Priority', 'Normal'],
      ['Dishes', '2 dishes'],
      ['Total', '€24.50'],
    ]);
  });

  it('a wider box gives the status first, then the priority and when it was sent', async () => {
    expect(columnHeaders((await shownAt(600)).wrapper)).toEqual(['Ticket', 'Priority', 'Status', 'Sent']);
  });

  it('says the dishes in words in Spanish too', async () => {
    const s = await shownAt(PHONE_BOX_PX, 'es');
    expect((await openRow(s.wrapper, 't2')).Platos).toBe('2 platos');
  });
});

describe('TicketsPage: Android Back with unsaved changes (hub#1046, BASE-F05)', () => {
  it('the cancel dialog as opened closes; a typed reason asks; emptied again it closes', async () => {
    const s = await setup();
    await s.show([PENDING]);
    await s.action('cancel', PENDING);
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('kitchen-tickets-cancel'),
      change: () => ionValue(s.inDoc('kitchen-tickets-cancel-reason'), 'Guest left', 'ionInput'),
      restore: () => ionValue(s.inDoc('kitchen-tickets-cancel-reason'), '', 'ionInput'),
    });
  });
});

describe('TicketsPage: its tab bar', () => {
  itPaintsTheTabsItsSessionOpens(
    () => setup({ session: EMPLOYEE }),
    [['display', 'Display'], ['tickets', 'Tickets'], ['history', 'History']],
  );
});
