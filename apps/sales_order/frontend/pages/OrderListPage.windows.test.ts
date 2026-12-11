// Ionic moves an inline window (deliver and invoice) to the end of the app once it is presented. Opening an order after
// it still paints the order's window: nothing of the page is placed beside a window that is no longer there.
import { DataTable } from '@erplora/ui/components';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import OrderViewModal from '../components/OrderViewModal.vue';
import { flush, mountSalesOrder, orderRow, page } from '../__tests__/mount-sales-order';
import OrderListPage from './OrderListPage.vue';

vi.mock('@ionic/vue', async (importOriginal) => {
  const { IonModalStub } = await import('../../../../packages/ui/src/components/FormModal/__tests__/ionModalStub');
  return { ...(await importOriginal<object>()), IonModal: IonModalStub };
});

const PENDING = orderRow();

describe('OrderListPage with its windows moved out by Ionic (SALES_ORDER-F09)', () => {
  it('opens an order after deliver and invoice was on screen', async () => {
    const m = await mountSalesOrder(OrderListPage, { path: '/sales_order/orders', locale: 'es' });
    await m.live();
    await m.result('sales_order.order.list', page([PENDING]));
    const windows = [...m.wrapper.element.querySelectorAll('[data-stub="ion-modal"]')];
    expect(windows.length).toBeGreaterThan(0);
    for (const window of windows) document.body.appendChild(window);

    m.wrapper.findComponent(DataTable as unknown as Component).vm.$emit('action', { actionId: 'view', row: PENDING });
    await flush();
    const view = m.wrapper.findComponent(OrderViewModal);
    expect(view.exists() && m.wrapper.element.contains(view.element)).toBe(true);
  });
});
