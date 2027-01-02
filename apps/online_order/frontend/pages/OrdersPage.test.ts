// Online orders → Orders (ONLINE_ORDER-F05, F10, F15): the orders of the tables without an open check and the orders
// ahead for pickup or delivery, oldest first and live, each with its table (or its customer, its time and, for
// delivery, its address), what it orders, its total and when it came. «Accept» puts it into its table's check, or an
// order ahead into a check of its own, and sends it to the kitchen; «Reject» asks first. Whoever may only see them
// decides nothing.
import type { DataTableAction } from '@erplora/ui/components';
import { toastError, toastSuccess } from '@erplora/ui/shell';
import { columnHeaders, offeredRowActions, openRow, pressRowAction } from '@erplora/ui/testing/data-table';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { WaitingOrderOut } from '../../../../frontend/generated/operation-types/online_order';
import { flush, itFollowsTheListLive, type MountOptions, mountListPage, ORDER_VIEWER, STAFF, waitingRow } from '../__tests__/mount-online-order';
import OrdersPage from './OrdersPage.vue';
import { layOutTables } from '../../../../frontend/testing/table-box';

const confirm = vi.hoisted(() => vi.fn());
vi.mock('@erplora/ui/components', async (original) => (await import('../__tests__/confirm')).componentsConfirmingWith(original, confirm));

const OP = 'online_order.order.list';
const ACCEPT = '/api/online_order/orders/accept';
const REJECT = '/api/online_order/orders/reject';
const FOUR = waitingRow();
const TEN = waitingRow({
  number: '10',
  table: '10 (no zone)',
  zone_name: null,
  lines: [{ name: 'Cola', quantity: '1.000', unit: 'ud', picks: [], notes: '' }],
  total: 250,
});
const GONE = waitingRow({ id: 'gone', number: null });
const PICKUP = waitingRow({
  id: 'ana',
  channel: 'takeaway',
  table_id: null,
  number: null,
  customer_name: 'Ana García',
  customer_phone: '+34600111222',
  pickup_at: '2026-11-20T12:30:00Z',
});

const DELIVERY = waitingRow({
  ...PICKUP,
  id: 'bea',
  channel: 'delivery',
  address: 'Calle Mayor 3, 2.º B',
  postal_code: '28001',
  delivery_fee: 250,
  lines: [{ name: 'Croquettes', quantity: '2.000', unit: 'ud', picks: [], notes: '' }],
  total: 1750,
});

beforeEach(() => confirm.mockReset());

const setup = (options: MountOptions = {}) =>
  mountListPage<WaitingOrderOut>(OrdersPage, { testid: 'online-order-orders', op: OP }, { session: STAFF, ...options });

/** What the row of the order `id` says it orders, line by line. */
const orderLines = (s: Awaited<ReturnType<typeof setup>>, id: string) =>
  s.wrapper.findAll(`[data-testid="online-order-orders-row"][data-id="${id}"] [data-testid="online-order-orders-line"]`).map((line) => line.text());

describe('OrdersPage: the list', () => {
  it('follows the waiting orders oldest first with Where, Customer, Order, Total and Sent', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ limit: 100, offset: 0 }]);
    expect(s.prop('loading')).toBe(true);
    await s.show([FOUR, TEN, GONE]);
    expect(s.prop('loading')).toBe(false);
    expect(s.prop<{ key: string; label: string }[]>('columns').map((c) => [c.key, c.label])).toEqual([
      ['table', 'Where'],
      ['customer', 'Customer'],
      ['summary', 'Order'],
      ['total', 'Total'],
      ['created_at', 'Sent'],
    ]);
    const four = s.cells(0);
    expect(four.slice(0, 2)).toEqual(['Table 4 · Terrace', '']);
    expect(orderLines(s, FOUR.id)).toEqual(['2× Croquettes (Aioli) «No salt»', '1× Menu of the day (Lentils, 2× Hake)']);
    expect(four[3]).toMatch(/29[.,]50/);
    expect(four[4]).toMatch(/2026/);
    expect(s.cells(1).slice(0, 2)).toEqual(['Table 10', '']);
    expect(orderLines(s, TEN.id)).toEqual(['1× Cola']);
    expect(s.cells(2)[0]).toBe('Deleted table');
  });

  // What was ordered is what the order is decided by: each line reads whole, one under the other, never cut with «…»
  // into one line that a tablet gives no title to read.
  it('says what was ordered line by line, each whole, and a delivery one ends in its charge', async () => {
    const s = await setup();
    await s.show([FOUR, DELIVERY]);
    expect(orderLines(s, FOUR.id)).toEqual(['2× Croquettes (Aioli) «No salt»', '1× Menu of the day (Lentils, 2× Hake)']);
    expect(orderLines(s, DELIVERY.id)).toEqual(['2× Croquettes', 'Delivery €2.50']);
    expect(s.wrapper.find(`[data-id="${FOUR.id}"] [data-column=summary] .data-table__text`).exists(), 'no one-line text to cut').toBe(false);
  });

  // Where a delivery goes is decided by too: the customer's text runs onto more lines rather than end in «…».
  it('says who ordered it ahead and where it goes whole, never cut into one line', async () => {
    const s = await setup();
    await s.show([DELIVERY]);
    const customer = s.wrapper.find(`[data-id="${DELIVERY.id}"] [data-column=customer]`);
    expect(customer.text()).toBe('Ana García · +34 600 111 222 · Calle Mayor 3, 2.º B · 28001');
    expect(customer.find('.data-table__text').exists(), 'no one-line text to cut').toBe(false);
  });

  it('without orders says so', async () => {
    const s = await setup();
    expect(await s.emptySays()).toEqual(['No orders to accept', 'The orders of tables without an open check and those ordered ahead will show up here.']);
  });

  itFollowsTheListLive(setup, { op: OP, testid: 'online-order-orders', rows: [FOUR], firstCell: 'Table 4 · Terrace' });

  describe('a narrower list', () => {
    afterEach(() => vi.restoreAllMocks());

    // «Where» keeps the room of «Delivery · 12:30 PM»: the list gives up «Sent» before it cuts the hour.
    it('keeps what was ordered beside where; the customer leaves first, then the total, then when it was sent', async () => {
      layOutTables(620);
      const s = await setup();
      await s.show([FOUR, TEN]);
      expect(columnHeaders(s.wrapper)).toEqual(['Where', 'Order']);
      expect(Object.keys(await openRow(s.wrapper, FOUR.id))).toEqual(['Customer', 'Total', 'Sent']);
    });

    it('on a tablet only the customer waits under the row', async () => {
      layOutTables(786);
      const s = await setup();
      await s.show([FOUR, TEN]);
      expect(columnHeaders(s.wrapper)).toEqual(['Where', 'Order', 'Total', 'Sent']);
    });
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
    expect(confirm).not.toHaveBeenCalled();
    expect(s.sent()).toEqual([{ method: 'POST', path: ACCEPT, query: {}, body: { id: 'o4' } }]);
    expect(toastSuccess).toHaveBeenCalledWith('The order of table 4 is in its check and on its way to the kitchen.');
  });

  it('«Reject» asks first and, confirmed, rejects the order', async () => {
    confirm.mockResolvedValue(true);
    const s = await setup();
    await s.show([FOUR]);
    s.answer(200, { id: 'o4', status: 'rejected' });
    await pressRowAction(s.wrapper, 'o4', 'reject');
    await flush();
    expect(confirm).toHaveBeenCalledWith({
      title: 'Reject the order of table 4?',
      message: 'Nothing of it goes into the table’s check or to the kitchen.',
      confirmLabel: 'Reject',
      tone: 'danger',
    });
    expect(s.sent()).toEqual([{ method: 'POST', path: REJECT, query: {}, body: { id: 'o4' } }]);
    expect(toastSuccess).toHaveBeenCalledWith('The order of table 4 was rejected.');
  });

  it('a rejection not confirmed changes nothing', async () => {
    confirm.mockResolvedValue(false);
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

  it('rejecting the order of a deleted table names no table number', async () => {
    confirm.mockResolvedValue(true);
    const s = await setup();
    await s.show([GONE]);
    s.answer(200, { id: 'gone', status: 'rejected' });
    await pressRowAction(s.wrapper, 'gone', 'reject');
    await flush();
    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ title: 'Reject the order of a deleted table?' }));
    expect(toastSuccess).toHaveBeenCalledWith('The order of a deleted table was rejected.');
  });

  it('a double tap on Accept sends it once, and both buttons of the row wait meanwhile', async () => {
    const s = await setup();
    await s.show([FOUR, TEN]);
    const action = (id: string) => s.prop<DataTableAction<WaitingOrderOut>[]>('actions').find((one) => one.id === id)!;
    s.answer(200, { id: 'o4', status: 'accepted' });
    s.table().vm.$emit('action', { actionId: 'accept', row: FOUR });
    s.table().vm.$emit('action', { actionId: 'accept', row: FOUR });
    s.table().vm.$emit('action', { actionId: 'reject', row: FOUR });
    expect([action('accept').loading?.(FOUR), action('reject').loading?.(FOUR), action('accept').loading?.(TEN)]).toEqual([
      true,
      true,
      false,
    ]);
    await flush();
    expect(s.sent()).toEqual([{ method: 'POST', path: ACCEPT, query: {}, body: { id: 'o4' } }]);
    expect(confirm).not.toHaveBeenCalled();
    expect(action('accept').loading?.(FOUR)).toBe(false);
  });

  it('while one order is decided another can be decided too', async () => {
    const s = await setup();
    await s.show([FOUR, TEN]);
    const accept = () => s.prop<DataTableAction<WaitingOrderOut>[]>('actions').find((one) => one.id === 'accept')!;
    s.answer(200, { id: 'o4', status: 'accepted' });
    s.table().vm.$emit('action', { actionId: 'accept', row: FOUR });
    s.table().vm.$emit('action', { actionId: 'accept', row: TEN });
    expect([accept().loading?.(FOUR), accept().loading?.(TEN)]).toEqual([true, true]);
    await flush();
    expect(s.sent().map((call) => (call as { body: unknown }).body)).toEqual([{ id: FOUR.id }, { id: TEN.id }]);
    expect([accept().loading?.(FOUR), accept().loading?.(TEN)]).toEqual([false, false]);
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
    confirm.mockResolvedValue(false);
    await pressRowAction(s.wrapper, 'gone', 'reject');
    await flush();
    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        title: '¿Rechazar el pedido de una mesa borrada?',
        message: 'No entra nada de él en la cuenta de la mesa ni en cocina.',
      }),
    );
    expect(s.prop<{ label: string }[]>('columns').map((c) => c.label)).toEqual(['Dónde', 'Cliente', 'Pedido', 'Total', 'Llegó']);
  });
});

/** What rejecting an order ahead warns of: it has no table, so it names none. */
const AHEAD_WARNING = {
  en: 'No check is opened and nothing goes to the kitchen. The customer will see that it was rejected.',
  es: 'No se abre ninguna cuenta ni va nada a cocina. El cliente lo verá rechazado.',
} as const;

/** Shows `row` alone and rejects it, the person confirming as `confirm` answers and the server agreeing. */
async function rejected(s: Awaited<ReturnType<typeof setup>>, row: WaitingOrderOut): Promise<void> {
  await s.show([row]);
  s.answer(200, { id: row.id, status: 'rejected' });
  await pressRowAction(s.wrapper, row.id, 'reject');
  await flush();
}

/** `row`, an order ahead, is asked about by its title and with its own warning, and said rejected once confirmed. */
async function rejectsAhead(row: WaitingOrderOut, said: { locale: 'en' | 'es'; title: string; toast: string }) {
  confirm.mockResolvedValue(true);
  const s = await setup({ locale: said.locale });
  await rejected(s, row);
  expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ title: said.title, message: AHEAD_WARNING[said.locale] }));
  expect(toastSuccess).toHaveBeenCalledWith(said.toast);
  return s;
}

describe('OrdersPage: a pickup order', () => {
  it('says it is for pickup and at what time, the hour alone (it is for the day it was sent), and who ordered it with their phone', async () => {
    const s = await setup();
    await s.show([PICKUP]);
    const [where, customer] = s.cells(0);
    expect(where).toMatch(/^Pickup · (12|1):30\sPM$/);
    expect(customer).toBe('Ana García · +34 600 111 222');
  });

  it('is rejected asking first by the customer’s name', async () => {
    const s = await rejectsAhead(PICKUP, {
      locale: 'en',
      title: 'Reject Ana García’s pickup order?',
      toast: 'Ana García’s pickup order was rejected.',
    });
    expect(offeredRowActions(s.wrapper, 'ana')).toEqual(['accept', 'reject']);
  });

  it.each([
    { locale: 'en', name: 'Ana García', toast: 'Ana García’s pickup order is on its way to the kitchen.' },
    { locale: 'es', name: 'Ana García', toast: 'El encargo de Ana García va a cocina.' },
    { locale: 'en', name: null, toast: 'The pickup order of a deleted customer is on its way to the kitchen.' },
    { locale: 'es', name: null, toast: 'El encargo de un cliente borrado va a cocina.' },
  ] as const)('«Accept» sends it to its takeaway check without asking, by the customer’s name ($locale, $name)', async (said) => {
    const s = await setup({ locale: said.locale });
    await s.show([{ ...PICKUP, customer_name: said.name }]);
    s.answer(200, { id: 'ana', status: 'accepted' });
    await pressRowAction(s.wrapper, 'ana', 'accept');
    await flush();
    expect(confirm).not.toHaveBeenCalled();
    expect(s.sent()).toEqual([{ method: 'POST', path: ACCEPT, query: {}, body: { id: 'ana' } }]);
    expect(toastSuccess).toHaveBeenCalledWith(said.toast);
  });

  it.each([
    {
      locale: 'en',
      cell: 'Deleted customer',
      title: 'Reject the pickup order of a deleted customer?',
      toast: 'The pickup order of a deleted customer was rejected.',
    },
    {
      locale: 'es',
      cell: 'Cliente borrado',
      title: '¿Rechazar el encargo de un cliente borrado?',
      toast: 'Se ha rechazado el encargo de un cliente borrado.',
    },
  ] as const)('of a customer whose card was deleted says so, and is rejected without a name ($locale)', async (said) => {
    const s = await rejectsAhead({ ...PICKUP, customer_name: null, customer_phone: null }, said);
    expect(s.cells(0)[1]).toBe(said.cell);
  });

  it('speaks Spanish', async () => {
    confirm.mockResolvedValue(false);
    const s = await setup({ locale: 'es' });
    await s.show([PICKUP]);
    expect(s.cells(0)[0]).toMatch(/^Para recoger · 1[23]:30$/);
    await pressRowAction(s.wrapper, 'ana', 'reject');
    await flush();
    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ title: '¿Rechazar el encargo de Ana García?', message: AHEAD_WARNING.es }));
  });
});

describe('OrdersPage: a delivery order', () => {
  it('says it is for delivery and when, who ordered it with their phone and address, and ends in its charge', async () => {
    const s = await setup();
    await s.show([DELIVERY]);
    const [where, customer, , total] = s.cells(0);
    expect(where).toMatch(/^Delivery · (12|1):30\sPM$/);
    expect(customer).toBe('Ana García · +34 600 111 222 · Calle Mayor 3, 2.º B · 28001');
    expect(orderLines(s, DELIVERY.id)).toEqual(['2× Croquettes', 'Delivery €2.50']);
    expect(total).toMatch(/17[.,]50/);
  });

  it.each([
    { locale: 'en', charge: 'Free delivery' },
    { locale: 'es', charge: 'Envío gratis' },
  ] as const)('a free one says so ($locale)', async (said) => {
    const s = await setup({ locale: said.locale });
    await s.show([{ ...DELIVERY, delivery_fee: 0 }]);
    expect(orderLines(s, DELIVERY.id)).toEqual(['2× Croquettes', said.charge]);
  });

  it('of a deleted card still says where it goes', async () => {
    const s = await setup();
    await s.show([{ ...DELIVERY, customer_name: null, customer_phone: null }]);
    expect(s.cells(0)[1]).toBe('Deleted customer · Calle Mayor 3, 2.º B · 28001');
  });

  it.each([
    { locale: 'en', cell: 'Deleted customer', refusal: 'This order no longer has a delivery address: reject it.' },
    { locale: 'es', cell: 'Cliente borrado', refusal: 'Este encargo ya no tiene dirección de entrega: recházalo.' },
  ] as const)('of erased data says neither who nor where, and why it cannot be accepted ($locale)', async (said) => {
    const s = await setup({ locale: said.locale });
    await s.show([{ ...DELIVERY, customer_name: null, customer_phone: null, address: '', postal_code: '' }]);
    const [where, customer, summary] = s.cells(0);
    expect(where, 'it keeps its hour').toMatch(/\d:30/);
    expect(customer).toBe(said.cell);
    expect(summary).toMatch(/2[.,]50/);
    expect(offeredRowActions(s.wrapper, 'bea')).toEqual(['accept', 'reject']);
    s.answer(409, { error: { code: 'online_order.no_delivery_address', message: said.refusal } });
    await pressRowAction(s.wrapper, 'bea', 'accept');
    await flush();
    expect(toastError).toHaveBeenCalledWith(said.refusal);
  });

  it.each([
    { locale: 'en', name: 'Ana García', toast: 'Ana García’s delivery order is on its way to the kitchen.' },
    { locale: 'es', name: 'Ana García', toast: 'El encargo de Ana García va a cocina.' },
    { locale: 'en', name: null, toast: 'The delivery order of a deleted customer is on its way to the kitchen.' },
    { locale: 'es', name: null, toast: 'El encargo de un cliente borrado va a cocina.' },
  ] as const)('«Accept» sends it to its check without asking, by the customer’s name ($locale, $name)', async (said) => {
    const s = await setup({ locale: said.locale });
    await s.show([{ ...DELIVERY, customer_name: said.name }]);
    expect(offeredRowActions(s.wrapper, 'bea')).toEqual(['accept', 'reject']);
    s.answer(200, { id: 'bea', status: 'accepted' });
    await pressRowAction(s.wrapper, 'bea', 'accept');
    await flush();
    expect(confirm).not.toHaveBeenCalled();
    expect(s.sent()).toEqual([{ method: 'POST', path: ACCEPT, query: {}, body: { id: 'bea' } }]);
    expect(toastSuccess).toHaveBeenCalledWith(said.toast);
  });

  it.each([
    { locale: 'en', name: 'Ana García', title: 'Reject Ana García’s delivery order?', toast: 'Ana García’s delivery order was rejected.' },
    { locale: 'es', name: 'Ana García', title: '¿Rechazar el encargo de Ana García?', toast: 'Se ha rechazado el encargo de Ana García.' },
    {
      locale: 'en',
      name: null,
      title: 'Reject the delivery order of a deleted customer?',
      toast: 'The delivery order of a deleted customer was rejected.',
    },
    {
      locale: 'es',
      name: null,
      title: '¿Rechazar el encargo de un cliente borrado?',
      toast: 'Se ha rechazado el encargo de un cliente borrado.',
    },
  ] as const)('is rejected asking first by the customer’s name ($locale, $name)', async (said) => {
    await rejectsAhead({ ...DELIVERY, customer_name: said.name }, said);
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show([DELIVERY]);
    const [where] = s.cells(0);
    expect(where).toMatch(/^A domicilio · 1[23]:30$/);
    expect(orderLines(s, DELIVERY.id)).toEqual(['2× Croquettes', expect.stringMatching(/^Envío 2,50\s€$/)]);
  });
});
