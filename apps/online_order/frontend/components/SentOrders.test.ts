// SentOrders (ONLINE_ORDER-F06, F11, F16): the orders a customer's phone sent from the table's page or the page to order
// ahead, above the menu. Each one with what it asks for, its total and when it was sent, a delivery one also with when it
// is delivered, and its status in a pill with what it means for the customer: pending, accepted (one ordered ahead, when
// it is paid) or rejected. While a read does not get through, it says it is reconnecting and keeps what it shows.
import { untitledIconButtons } from '@erplora/ui/testing';
import { describe, expect, it } from 'vitest';

import { mountInShell, settle } from '../__tests__/mount-online-order';
import { CROQUETTES_SENT, MONEY, VISITOR, words } from '../__tests__/table-page';
import en from '../locale/en.json';
import es from '../locale/es.json';
import type { PublicOrderOut } from '../../../../frontend/generated/operation-types/online_order';
import SentOrders from './SentOrders.vue';

const [source] = Object.values(
  import.meta.glob('./SentOrders.vue', { query: '?raw', import: 'default', eager: true }) as Record<string, string>,
);

const ORDERS: PublicOrderOut[] = [
  {
    id: 'o3',
    status: 'rejected',
    lines: [{ name: 'Cola', quantity: '3.000', unit: 'ud', picks: [], notes: '' }],
    total: 750,
    created_at: '2026-12-02T13:20:00Z',
    channel: 'dine_in',
    time: null,
  },
  {
    id: 'o2',
    status: 'accepted',
    lines: [{ name: 'Menu of the day', quantity: '1.000', unit: 'ud', picks: ['Lentils', 'Hake'], notes: '' }],
    total: 1550,
    created_at: '2026-12-02T13:10:00Z',
    channel: 'dine_in',
    time: null,
  },
  { ...CROQUETTES_SENT, id: 'o1' },
];

async function setup(reconnecting = false, locale: 'en' | 'es' = 'en', orders = ORDERS, more: object = {}) {
  const mounted = await mountInShell(
    SentOrders,
    { props: { orders, money: MONEY, timeZone: 'Europe/Madrid', reconnecting, ...more }, locale, session: VISITOR },
    { path: '/p/casa-pepe/order/code', session: VISITOR, messages: { en, es } },
  );
  await settle();
  return mounted;
}

describe('SentOrders', () => {
  it('on a visitor’s page it asks the session for nothing and says when each order was sent on the clock it is given', async () => {
    const sent = (s: Awaited<ReturnType<typeof setup>>) => words(s.inDoc('oo-sent-order-o3')!);
    const madrid = await setup(false, 'en', ORDERS, { timeZone: 'Europe/Madrid' });
    expect(madrid.params('base.business.get')).toEqual([]);
    expect(sent(madrid)).toContain('€7.50 · Dec 2, 2026, 2:20 PM');
    madrid.wrapper.unmount();
    const tokyo = await setup(false, 'en', ORDERS, { timeZone: 'Asia/Tokyo' });
    expect(sent(tokyo)).toContain('€7.50 · Dec 2, 2026, 10:20 PM');
  });

  it('lists the orders as given, newest first, each with what it asks for, its total and its status', async () => {
    const s = await setup();
    const list = s.inDoc('oo-sent-orders')!;
    expect(list.querySelector('ion-list-header')!.textContent).toContain('Your orders');
    const rows = [...list.querySelectorAll('[data-testid^="oo-sent-order-"]')];
    expect(rows.map((row) => row.getAttribute('data-status'))).toEqual(['rejected', 'accepted', 'pending']);
    const pending = words(s.inDoc('oo-sent-order-o1')!);
    expect(pending).toContain('2× Croquettes (Aioli) «No salt»');
    expect(pending).toContain('€16.00');
    expect(pending).toContain('Pending');
    expect(pending).toContain('The restaurant will confirm it shortly.');
  });

  it('says what an accepted and a rejected order mean for the customer', async () => {
    const s = await setup();
    const accepted = words(s.inDoc('oo-sent-order-o2')!);
    expect(accepted).toContain('Accepted');
    expect(accepted).toContain('It is on the table’s check and on its way to the kitchen.');
    const rejected = words(s.inDoc('oo-sent-order-o3')!);
    expect(rejected).toContain('Rejected');
    expect(rejected).toContain('The restaurant did not accept it. Ask the staff for help.');
  });

  it.each([
    { locale: 'en', said: 'It is on its way to the kitchen. You pay when you pick it up.' },
    { locale: 'es', said: 'Ya va a cocina. Se paga al recogerlo.' },
  ] as const)('says an accepted pickup order is on its way and paid on pickup ($locale)', async ({ locale, said }) => {
    const ahead: PublicOrderOut = { ...ORDERS[1]!, id: 'p1', channel: 'takeaway', time: '13:30' };
    const s = await setup(false, locale, [ahead]);
    const accepted = words(s.inDoc('oo-sent-order-p1')!);
    expect(accepted).toContain(said);
    expect(accepted).not.toContain(locale === 'en' ? 'table' : 'mesa');
    expect(accepted).not.toMatch(/Delivery|domicilio/);
  });

  it.each([
    { locale: 'en', status: 'pending', at: 'Delivery · 9:30 PM', total: '€17.50', said: 'The restaurant will confirm it shortly.' },
    { locale: 'es', status: 'pending', at: 'A domicilio · 21:30', total: '17,50 €', said: 'El local lo confirmará enseguida.' },
    { locale: 'en', status: 'accepted', at: 'Delivery · 9:30 PM', total: '€17.50', said: 'It is on its way to the kitchen. You pay when you receive it.' },
    { locale: 'es', status: 'accepted', at: 'A domicilio · 21:30', total: '17,50 €', said: 'Ya va a cocina. Se paga al recibirlo.' },
    { locale: 'en', status: 'rejected', at: 'Delivery · 9:30 PM', total: '€17.50', said: 'Ask the staff for help.' },
    { locale: 'es', status: 'rejected', at: 'A domicilio · 21:30', total: '17,50 €', said: 'Pide ayuda al personal.' },
  ] as const)('says when a $status delivery order is delivered, its total and what that means ($locale)', async (order) => {
    const ahead: PublicOrderOut = { ...ORDERS[2]!, id: 'd1', status: order.status, channel: 'delivery', time: '21:30', total: 1750 };
    const s = await setup(false, order.locale, [ahead]);
    const row = words(s.inDoc('oo-sent-order-d1')!);
    expect(row).toContain(order.at);
    expect(row).toContain(order.total);
    expect(row).toContain(order.said);
  });

  it('says no delivery time of a table’s order', async () => {
    const s = await setup();
    expect(words(s.inDoc('oo-sent-orders')!)).not.toContain('Delivery');
  });

  it('says it is reconnecting only while a read does not get through, keeping the orders', async () => {
    expect((await setup()).inDoc('oo-sent-reconnecting')).toBeNull();
    const s = await setup(true);
    expect(words(s.inDoc('oo-sent-reconnecting')!)).toBe('Reconnecting…');
    expect(s.inDoc('oo-sent-order-o1')).not.toBeNull();
  });

  it('speaks Spanish to a phone in Spanish', async () => {
    const s = await setup(false, 'es');
    expect(s.inDoc('oo-sent-orders')!.querySelector('ion-list-header')!.textContent).toContain('Tus pedidos');
    const pending = words(s.inDoc('oo-sent-order-o1')!);
    expect(pending).toContain('Pendiente');
    expect(pending).toContain('16,00 €');
    expect(pending).toContain('El local lo confirmará enseguida.');
    expect(words(s.inDoc('oo-sent-order-o3')!)).toContain('El local no lo ha aceptado. Pide ayuda al personal.');
  });

  it.each([
    { locale: 'en', label: 'Cancelled', said: 'You cancelled it.' },
    { locale: 'es', label: 'Cancelado', said: 'Lo has cancelado.' },
  ] as const)('says an order its customer cancelled is cancelled ($locale)', async ({ locale, label, said }) => {
    const s = await setup(false, locale, [{ ...CROQUETTES_SENT, id: 'c1', status: 'cancelled' }]);
    const row = words(s.inDoc('oo-sent-order-c1')!);
    expect(row).toContain(label);
    expect(row).toContain(said);
  });

  it('offers to cancel only a pending order of a table, with its icon and its name for whoever cannot see it', async () => {
    expect((await setup()).inDoc('oo-sent-cancel-o1')).toBeNull();
    const s = await setup(false, 'es', ORDERS, { cancellable: true });
    const cancel = s.inDoc('oo-sent-cancel-o1')!;
    expect([cancel.getAttribute('aria-label'), cancel.getAttribute('title')]).toEqual(['Cancelar pedido', 'Cancelar pedido']);
    expect(words(cancel)).toBe('');
    expect(s.inDoc('oo-sent-cancel-o2')).toBeNull();
    expect(s.inDoc('oo-sent-cancel-o3')).toBeNull();
    expect(untitledIconButtons(source)).toEqual([]);
    (cancel as HTMLElement).click();
    await settle();
    expect(s.wrapper.emitted('cancel')).toEqual([[ORDERS[2]]]);
  });

  it('waits on the order being cancelled and says why a cancellation did not go through', async () => {
    const s = await setup(false, 'en', ORDERS, { cancellable: true, cancelling: 'o1', error: 'This order has already been decided.' });
    const cancel = s.inDoc('oo-sent-cancel-o1')!;
    expect((cancel as HTMLElement & { disabled: boolean }).disabled).toBe(true);
    expect(cancel.querySelector('ion-spinner')).not.toBeNull();
    expect(words(s.inDoc('oo-sent-cancel-error')!)).toBe('This order has already been decided.');
    expect(s.inDoc('oo-sent-cancel-error')!.getAttribute('role')).toBe('alert');
  });
});
