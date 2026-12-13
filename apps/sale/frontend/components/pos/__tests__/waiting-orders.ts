// Fixtures of the till's tests of the orders a table's customers sent from its QR (ONLINE_ORDER-F05): a server who
// sees and decides them, and an order of Online orders' list that waits.
import type { SessionMe } from '@erplora/ui/shell';

import { MANAGER } from '../../../__tests__/mount-sale';
import type { WaitingOrder } from '../../../composables/pos/useWaitingOrders';
import { WAITER } from './table-picker';

export const ORDERS = 'online_order.order.list';

/** Online orders on, and the person sees and decides the tables' orders. */
export const SERVER: SessionMe = {
  ...MANAGER,
  permissions: [...MANAGER.permissions, 'online_order.view_order', 'online_order.change_order'],
  apps: [{ label: 'online_order', state: 'on' }],
};

/** The waiter of «Choose table», who also sees and decides the tables' orders. */
export const DECIDER: SessionMe = {
  ...WAITER,
  permissions: [...WAITER.permissions, 'online_order.view_order', 'online_order.change_order'],
  apps: [...WAITER.apps, { label: 'online_order', state: 'on' }],
};

let made = 0;
/** A table's order that waits, with an id of its own in every test: what one test taps never reaches another. */
export function waitingOrder(over: Partial<WaitingOrder> = {}): WaitingOrder {
  made += 1;
  return {
    id: `wo${made}`,
    channel: 'dine_in',
    table_id: 't1',
    table: 'Table 4',
    number: '4',
    zone_name: 'Terrace',
    customer_name: null,
    customer_phone: null,
    pickup_at: null,
    address: null,
    postal_code: null,
    delivery_fee: null,
    lines: [{ name: 'Croquettes', quantity: '2.000', unit: 'ud', picks: ['Aioli'], notes: 'No salt' }],
    total: 1500,
    created_at: '2026-12-11T20:05:00Z',
    ...over,
  };
}

export const orderPage = <T>(rows: T[]) => ({ rows, total: rows.length, limit: 100, offset: 0 });
