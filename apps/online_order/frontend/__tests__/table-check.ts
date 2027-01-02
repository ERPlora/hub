// Test data of a table's check as `online_order.public.check` answers it, shared by the tests of «Your check».
import type { TableCheckOut } from '../../../../frontend/generated/operation-types/online_order';

export const CHECK: TableCheckOut = {
  payable: true,
  reason: null,
  order_id: 'order-1',
  title: 'Table 4',
  version: 3,
  lines: [
    {
      id: 'l1',
      name: 'Croquettes',
      quantity: '2.000',
      unit: 'ud',
      modifiers: ['Aioli'],
      components: [],
      is_child: false,
      amount: 1600,
    },
    {
      id: 'l2',
      name: 'Menu of the day',
      quantity: '1.000',
      unit: 'ud',
      modifiers: [],
      components: ['Lentils', 'Hake'],
      is_child: false,
      amount: 1350,
    },
    { id: 'l3', name: 'Extra bread', quantity: '1.000', unit: 'ud', modifiers: [], components: [], is_child: true, amount: 120 },
  ],
  discount: 520,
  total: 2550,
  currency: 'EUR',
};

/** The check as the page reads it with nothing on it, for `reason`. */
export function notOffered(reason: NonNullable<TableCheckOut['reason']>): TableCheckOut {
  return { ...CHECK, payable: false, reason, order_id: null, version: null, lines: [], discount: 0, total: 0 };
}

/** The check as the page reads it when it may not be paid by card here, for `reason`: shown whole, not to pay. */
export function shownOnly(reason: NonNullable<TableCheckOut['reason']>): TableCheckOut {
  return { ...CHECK, payable: false, reason, order_id: null, version: null };
}
