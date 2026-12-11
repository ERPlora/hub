// Ionic moves an inline window (the order on a phone, deliver and invoice) to the end of the app once it is presented.
// Choosing the next customer after one of them was open still paints the page: nothing of it is placed beside a window
// that is no longer there.
import { describe, expect, it, vi } from 'vitest';

import CustomerPicker from '../components/CustomerPicker.vue';
import { customerRow, flush, LOIN, mountSalesOrder, orderOut, page, productRow } from '../__tests__/mount-sales-order';
import NewOrderPage from './NewOrderPage.vue';

vi.mock('@ionic/vue', async (importOriginal) => {
  const { IonModalStub } = await import('../../../../packages/ui/src/components/FormModal/__tests__/ionModalStub');
  return { ...(await importOriginal<object>()), IonModal: IonModalStub };
});

const PLAZA = customerRow();
const ANSWERS: Record<string, [number, unknown]> = {
  '/api/sales_order/usual': [200, { price_list: null, last_order: null, rows: [productRow(), LOIN] }],
  '/api/sales_order/catalog': [200, { price_list: null, rows: [productRow(), LOIN], total: 2, limit: 100, offset: 0, categories: [] }],
  '/api/sales_order/customers': [200, { ...page([PLAZA]), recent: [] }],
  '/api/sales_order/orders': [201, orderOut({ number: 'P-2026-0143' })],
};

describe('NewOrderPage with its windows moved out by Ionic (SALES_ORDER-F05)', () => {
  it('is ready for the next customer once the order is saved', async () => {
    const m = await mountSalesOrder(NewOrderPage, { path: '/sales_order/new', answers: ANSWERS, locale: 'es' });
    await m.live();
    await flush();
    m.wrapper.findComponent(CustomerPicker).vm.$emit('choose', PLAZA);
    await flush();
    await m.find('sales-order-product-p1-quantity-plus').trigger('click');
    await flush();
    const windows = [...m.wrapper.element.querySelectorAll('[data-stub="ion-modal"]')];
    expect(windows.length).toBeGreaterThan(0);
    for (const window of windows) document.body.appendChild(window);

    await m.find('sales-order-save').trigger('click');
    await flush();
    expect(m.wrapper.element.contains(m.wrapper.findComponent(CustomerPicker).element)).toBe(true);
  });
});
