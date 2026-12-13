// The orders a table's customers sent from its QR that wait for the staff (ONLINE_ORDER-F05), read from Online orders by
// the name of its list while that app is on and the person may see its orders: Sales does not require it. A table's
// order blinks until someone taps its table on this device, on any piece of the till; another order of the same table
// blinks again.
import type { SessionMe } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { MANAGER, mountComposable } from '../../__tests__/mount-sale';
import { ORDERS, orderPage, SERVER, waitingOrder } from '../../components/pos/__tests__/waiting-orders';
import { useWaitingOrders } from './useWaitingOrders';

async function setup(session: SessionMe = SERVER) {
  let waiting!: ReturnType<typeof useWaitingOrders>;
  const m = await mountComposable(
    () => {
      waiting = useWaitingOrders();
    },
    { session },
  );
  return { ...m, waiting: () => waiting };
}

describe('useWaitingOrders', () => {
  it('reads Online orders’ waiting orders whole and keeps only the tables’ ones', async () => {
    const m = await setup();
    await m.live();
    expect(m.params(ORDERS)).toEqual([{ limit: 100, offset: 0 }]);
    const mine = waitingOrder();
    await m.result(ORDERS, orderPage([mine, waitingOrder({ channel: 'takeaway', table_id: null, number: null })]));
    expect(m.waiting().orders.value.map((order) => order.id)).toEqual([mine.id]);
    expect(m.waiting().ofTable('t1').map((order) => order.id)).toEqual([mine.id]);
    expect(m.waiting().ofTable('t2')).toEqual([]);
  });

  it('a table blinks until it is tapped here, and again with another order', async () => {
    const m = await setup();
    await m.live();
    const first = waitingOrder();
    await m.result(ORDERS, orderPage([first, waitingOrder({ table_id: 't2', number: '5' })]));
    const { blinks, anyBlinks, see, ofTable } = m.waiting();
    expect([blinks('t1'), blinks('t2'), anyBlinks.value]).toEqual([true, true, true]);
    see(ofTable('t1'));
    expect([blinks('t1'), blinks('t2'), anyBlinks.value]).toEqual([false, true, true]);
    see(ofTable('t2'));
    expect(anyBlinks.value).toBe(false);
    await m.result(ORDERS, orderPage([first, waitingOrder()]), {}, 2);
    expect([blinks('t1'), anyBlinks.value]).toEqual([true, true]);
  });

  it('asks nothing of Online orders while it is off, or to whoever may not see its orders', async () => {
    for (const session of [
      { ...SERVER, apps: [{ label: 'online_order', state: 'off' }] },
      { ...SERVER, permissions: MANAGER.permissions },
    ] as SessionMe[]) {
      const m = await setup(session);
      expect(m.params(ORDERS)).toEqual([]);
      expect([m.waiting().orders.value, m.waiting().anyBlinks.value]).toEqual([[], false]);
    }
  });
});
