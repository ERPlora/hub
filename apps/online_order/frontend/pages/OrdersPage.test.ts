// Online orders → Orders to accept (ONLINE_ORDER-F05): the orders of the tables without an open check, oldest first and
// live, each with its table, what it orders, its total and when it came. «Accept» puts it into its table's check and
// sends it to the kitchen; «Reject» asks first. Whoever may only see them decides nothing.
import { DataTable, EmptyState } from '@erplora/ui/components';
import { toastError, toastSuccess } from '@erplora/ui/shell';
import { offeredRowActions, pressRowAction } from '@erplora/ui/testing/data-table';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import {
  BYE,
  errorFrame,
  flush,
  type MountOptions,
  mountOnlineOrder,
  ORDER_VIEWER,
  page,
  STAFF,
  waitingRow,
} from '../__tests__/mount-online-order';
import OrdersPage from './OrdersPage.vue';

const mocks = vi.hoisted(() => ({ confirm: vi.fn() }));
vi.mock('@erplora/ui/components', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  useConfirm: () => ({ confirm: mocks.confirm }),
}));

const OP = 'online_order.order.list';
const ACCEPT = '/api/online_order/orders/accept';
const REJECT = '/api/online_order/orders/reject';
const FOUR = waitingRow();
const TEN = waitingRow({
  number: '10',
  table: '10 (no zone)',
  zone_name: null,
  lines: [{ name: 'Cola', quantity: 1, picks: [], notes: '' }],
  total: 250,
});
const GONE = waitingRow({ id: 'gone', number: null });

beforeEach(() => mocks.confirm.mockReset());

async function setup(options: MountOptions = {}) {
  const m = await mountOnlineOrder(OrdersPage, { session: STAFF, ...options });
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const cells = (i: number) =>
    m.wrapper.findAll('[data-testid="online-order-orders-row"]')[i].findAll('[role="cell"]').map((c) => c.text().trim());
  const show = (rows: ReturnType<typeof waitingRow>[]) => m.result(OP, page(rows, rows.length, 100, 0));
  return { ...m, table, prop, cells, show };
}

describe('OrdersPage: the list', () => {
  it('follows the waiting orders oldest first with Table, Order, Total and Sent', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ limit: 100, offset: 0 }]);
    expect(s.prop('loading')).toBe(true);
    await s.show([FOUR, TEN, GONE]);
    expect(s.prop('loading')).toBe(false);
    expect(s.prop<{ key: string; label: string }[]>('columns').map((c) => [c.key, c.label])).toEqual([
      ['table', 'Table'],
      ['summary', 'Order'],
      ['total', 'Total'],
      ['created_at', 'Sent'],
    ]);
    const four = s.cells(0);
    expect(four.slice(0, 2)).toEqual([
      'Table 4 · Terrace',
      '2× Croquettes (Aioli) «No salt» · 1× Menu of the day (Lentils, 2× Hake)',
    ]);
    expect(four[2]).toMatch(/29[.,]50/);
    expect(four[3]).toMatch(/2026/);
    expect(s.cells(1).slice(0, 2)).toEqual(['Table 10', '1× Cola']);
    expect(s.cells(2)[0]).toBe('Deleted table');
  });

  it('without orders says so', async () => {
    const s = await setup();
    await s.show([]);
    const empty = s.wrapper.findComponent(EmptyState);
    expect([empty.props('heading'), empty.props('message')]).toEqual([
      'No orders to accept',
      'The orders of tables without an open check will show up here.',
    ]);
  });

  it('says it is reconnecting while the stream recovers, and keeps what it painted', async () => {
    const s = await setup();
    await s.show([FOUR]);
    s.net.lastStream().push(BYE);
    await flush();
    expect(s.find('online-order-orders-reconnecting').text()).toBe('Reconnecting…');
    expect(s.cells(0)[0]).toBe('Table 4 · Terrace');
  });

  it('a list that does not load says why and retries', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(OP), 'base.unavailable'));
    await flush();
    expect(s.prop('error')).toBe('msg base.unavailable');
    const streams = s.net.streams.length;
    s.table().vm.$emit('retry');
    await flush();
    expect(s.net.streams.length).toBeGreaterThan(streams);
  });
});

describe('OrdersPage: deciding', () => {
  it('offers Accept and Reject on each order', async () => {
    const s = await setup();
    await s.show([FOUR]);
    expect(offeredRowActions(s.wrapper, 'o4')).toEqual(['accept', 'reject']);
  });

  it('«Accept» puts the order into its table’s check without asking', async () => {
    const s = await setup();
    await s.show([FOUR]);
    s.answer(200, { id: 'o4', status: 'accepted' });
    await pressRowAction(s.wrapper, 'o4', 'accept');
    await flush();
    expect(mocks.confirm).not.toHaveBeenCalled();
    expect(s.sent()).toEqual([{ method: 'POST', path: ACCEPT, query: {}, body: { id: 'o4' } }]);
    expect(toastSuccess).toHaveBeenCalledWith('The order of table 4 is in its check and on its way to the kitchen.');
  });

  it('«Reject» asks first and, confirmed, rejects the order', async () => {
    mocks.confirm.mockResolvedValue(true);
    const s = await setup();
    await s.show([FOUR]);
    s.answer(200, { id: 'o4', status: 'rejected' });
    await pressRowAction(s.wrapper, 'o4', 'reject');
    await flush();
    expect(mocks.confirm).toHaveBeenCalledWith({
      title: 'Reject the order of table 4?',
      message: 'Nothing of it goes into the table’s check or to the kitchen.',
      confirmLabel: 'Reject',
      tone: 'danger',
    });
    expect(s.sent()).toEqual([{ method: 'POST', path: REJECT, query: {}, body: { id: 'o4' } }]);
    expect(toastSuccess).toHaveBeenCalledWith('The order of table 4 was rejected.');
  });

  it('a rejection not confirmed changes nothing', async () => {
    mocks.confirm.mockResolvedValue(false);
    const s = await setup();
    await s.show([FOUR]);
    await pressRowAction(s.wrapper, 'o4', 'reject');
    await flush();
    expect(s.sent()).toEqual([]);
  });

  it('a refused decision says why', async () => {
    const s = await setup();
    await s.show([FOUR]);
    s.answer(409, { error: { code: 'online_order.order_decided', message: 'This order has already been decided.' } });
    await pressRowAction(s.wrapper, 'o4', 'accept');
    await flush();
    expect(toastError).toHaveBeenCalledWith('This order has already been decided.');
  });

  it('a deleted table’s order can only be rejected', async () => {
    const s = await setup();
    await s.show([GONE]);
    expect(offeredRowActions(s.wrapper, 'gone')).toEqual(['reject']);
  });

  it('whoever may only see the orders decides nothing', async () => {
    const s = await setup({ session: ORDER_VIEWER });
    await s.show([FOUR]);
    expect(offeredRowActions(s.wrapper, 'o4')).toEqual([]);
  });
});

describe('OrdersPage in Spanish', () => {
  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show([FOUR, GONE]);
    expect(s.cells(0)[0]).toBe('Mesa 4 · Terrace');
    expect(s.cells(1)[0]).toBe('Mesa borrada');
    expect(s.prop<{ label: string }[]>('columns').map((c) => c.label)).toEqual(['Mesa', 'Pedido', 'Total', 'Llegó']);
  });
});
