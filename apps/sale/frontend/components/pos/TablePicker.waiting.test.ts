// «Choose table» with Online orders on (SALE-F19, ONLINE_ORDER-F05): the table where an order from its QR waits is
// Occupied and still tapped. Its signal blinks until someone taps it here, and the tap opens the order on the till,
// with nothing seated; the order reads Online orders' list by its name, so Sales does not require that app.
import { describe, expect, it } from 'vitest';

import { click, settle } from '../../__tests__/mount-sale';
import { setup, table, WAITER } from './__tests__/table-picker';
import { DECIDER, ORDERS, orderPage, waitingOrder } from './__tests__/waiting-orders';
import TableOrderSheet from './TableOrderSheet.vue';
import WaitingMark from './WaitingMark.vue';

async function withAnOrder(locale: 'en' | 'es' = 'es') {
  const m = await setup({}, { locale, session: DECIDER });
  const order = waitingOrder();
  await m.result(ORDERS, orderPage([order]));
  await m.tables([table({ status: 'occupied' }), table({ id: 't2', number: '5', status: 'occupied' })]);
  return { ...m, order, tile: () => m.find('pos-table-tile-t1') };
}

const disabled = (element: Element) => (element as HTMLButtonElement).disabled;

describe('TablePicker: a table’s order from its QR', () => {
  it('its table can be tapped and blinks with the QR mark; its title says what a tap does', async () => {
    const m = await withAnOrder();
    expect([disabled(m.tile().element), disabled(m.find('pos-table-tile-t2').element)]).toEqual([false, true]);
    expect(m.tile().findComponent(WaitingMark).props()).toEqual({ blink: true, waiting: true, label: 'Pedido por aceptar' });
    expect(m.find('pos-table-tile-t2').findComponent(WaitingMark).props()).toMatchObject({ blink: false, waiting: false });
    expect(m.tile().attributes('title')).toBe(
      'Hay un pedido del QR de esta mesa esperando: tócala para aceptarlo o rechazarlo.',
    );
  });

  it('a tap opens its order without seating anything, and the table stops blinking but keeps its mark', async () => {
    const m = await withAnOrder();
    const sheet = () => m.wrapper.findComponent(TableOrderSheet);
    expect(sheet().props('open')).toBe(false);
    await click(m.tile().element);
    expect(m.posts()).toEqual([]);
    expect(sheet().props('open')).toBe(true);
    expect(sheet().props('orders')).toEqual([m.order]);
    expect(m.tile().findComponent(WaitingMark).props()).toMatchObject({ blink: false, waiting: true });
    expect(m.open.value).toBe(true);
  });

  it('its order accepted, «Choose table» closes and hands the table’s check to the till', async () => {
    const m = await withAnOrder();
    await click(m.tile().element);
    m.wrapper.findComponent(TableOrderSheet).vm.$emit('accepted', 'o7');
    await settle();
    expect(m.open.value).toBe(false);
    expect(m.picker().emitted('accepted')).toEqual([['o7']]);
    expect(m.picker().emitted('seated')).toBeUndefined();
  });

  it('stays one window at its root, with the order’s window inside: closing the picker takes its open window off the screen', async () => {
    // Ionic moves an open window to the app's root. Vue removes a root element wherever it is, but not a root that
    // is one of several: with the order's window beside it, the picker stayed on screen once a check was seated.
    const m = await withAnOrder();
    expect((m.picker().vm.$el as Node).nodeType).toBe(Node.ELEMENT_NODE);
    expect(m.wrapper.findComponent(TableOrderSheet).exists()).toBe(true);
  });

  it('without Online orders, or without seeing its orders, an Occupied table stays out of reach and nothing is asked', async () => {
    for (const session of [WAITER, { ...DECIDER, apps: WAITER.apps }]) {
      const m = await setup({}, { session });
      await m.tables([table({ status: 'occupied' })]);
      expect(m.params(ORDERS)).toEqual([]);
      expect(disabled(m.find('pos-table-tile-t1').element)).toBe(true);
      expect(m.find('pos-table-tile-t1').attributes('title')).toBe('Occupied: another check is at this table.');
    }
  });
});
