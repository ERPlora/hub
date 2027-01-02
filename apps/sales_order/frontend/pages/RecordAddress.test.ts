// Sales orders → Orders: an order opens in its window over the list with an address of its own (`open=<id>&modal=record`,
// kept by the table): a reload or a link opens it again, also when the page of the list does not show it, read by its
// id. Closing it takes it out of the address. «View» opens it, for everyone who sees the orders. The window carries «Copy
// link» and fills a phone's screen; the list has no «New».
import { afterEach, describe } from 'vitest';

import { type BusinessMountOptions, mountSalesOrder, orderOut, orderRow, page } from '../__tests__/mount-sales-order';
import OrderViewModal from '../components/OrderViewModal.vue';
import type { OrderRow } from '../../../../frontend/generated/operation-types/sales_order';
import OrderListPage from './OrderListPage.vue';
import { itOpensItsRecordAtItsAddress } from '../../../../frontend/testing/record-window';

afterEach(() => {
  document.body.innerHTML = '';
});

const ROWS = [orderRow(), orderRow({ id: 'o137', number: 'P-2026-0137', status: 'invoiced' })];

describe('OrderListPage: the order open in its window has its own address (SALES_ORDER-F09)', () => {
  itOpensItsRecordAtItsAddress<OrderRow>({
    mount: async (options: BusinessMountOptions) => {
      const m = await mountSalesOrder(OrderListPage, { path: '/sales_order/orders', ...options });
      await m.live();
      await m.result('sales_order.order.list', page(ROWS));
      return m;
    },
    rows: ROWS,
    elsewhere: orderRow({ id: 'o9', number: 'P-2026-0009' }),
    detail: '/api/sales_order/orders/detail',
    answer: (row) => orderOut(row),
    link: (id) => `/sales_order/orders?open=${id}&modal=record`,
    window: OrderViewModal,
    prop: 'orderId',
    holds: (row) => row.id,
    from: 'view',
    edit: null,
    create: null,
  });
});
