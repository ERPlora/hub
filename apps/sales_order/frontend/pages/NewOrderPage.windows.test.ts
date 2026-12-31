// Ionic moves an inline window (the order on a phone, deliver and invoice) to the end of the app once it is presented.
// Choosing the next customer after one of them was open still paints the page: nothing of it is placed beside a window
// that is no longer there. «Review order» opens the order on its lines, where a phone raises no keyboard, or on the notice
// above them when its prices could not be read.
import { afterEach, describe, expect, it, vi } from 'vitest';

import CustomerPicker from '../components/CustomerPicker.vue';
import { customerRow, flush, LOIN, mountSalesOrder, orderOut, page, productRow } from '../__tests__/mount-sales-order';
import NewOrderPage from './NewOrderPage.vue';

vi.mock('@ionic/vue', async (importOriginal) => (await import('../../../../base/frontend/__tests__/modal')).mockIonicModal(importOriginal));

const PLAZA = customerRow();
const ANSWERS: Record<string, [number, unknown]> = {
  '/api/sales_order/usual': [200, { price_list: null, last_order: null, rows: [productRow(), LOIN] }],
  '/api/sales_order/catalog': [200, { price_list: null, rows: [productRow(), LOIN], total: 2, limit: 100, offset: 0, categories: [] }],
  '/api/sales_order/prices': [200, { rows: [productRow(), LOIN] }],
  '/api/sales_order/customers': [200, { ...page([PLAZA]), recent: [] }],
  '/api/sales_order/orders': [201, orderOut({ number: 'P-2026-0143' })],
};

afterEach(() => {
  document.body.replaceChildren();
});

/** «Nuevo pedido» with the bar chosen and a box of the lager in it; `attachTo` puts it in the document, where it can
 *  take the focus. */
async function withABox(attachTo?: HTMLElement, answers = ANSWERS) {
  const m = await mountSalesOrder(NewOrderPage, { path: '/sales_order/new', answers, locale: 'es', attachTo });
  await m.live();
  await flush();
  m.wrapper.findComponent(CustomerPicker).vm.$emit('choose', PLAZA);
  await flush();
  await m.find('sales-order-product-p1-quantity-plus').trigger('click');
  await flush();
  return m;
}

describe('NewOrderPage with its windows moved out by Ionic (SALES_ORDER-F05)', () => {
  it('is ready for the next customer once the order is saved', async () => {
    const m = await withABox();
    const windows = [...m.wrapper.element.querySelectorAll('[data-stub="ion-modal"]')];
    expect(windows.length).toBeGreaterThan(0);
    for (const window of windows) document.body.appendChild(window);

    await m.find('sales-order-save').trigger('click');
    await flush();
    expect(m.wrapper.element.contains(m.wrapper.findComponent(CustomerPicker).element)).toBe(true);
  });

  it('opens «Review order» on its lines, not in the boxes of the first one (SALES_ORDER-F04)', async () => {
    const m = await withABox(document.body.appendChild(document.createElement('div')));
    await m.find('sales-order-review').trigger('click');
    await flush();
    expect(document.activeElement?.getAttribute('data-testid')).toBe('sales-order-lines');
  });

  it('opens «Review order» on the prices it could not read, which its lines would push out of view on a phone', async () => {
    const failing = { ...ANSWERS, '/api/sales_order/prices': [500, { error: { code: 'server_error', message: 'Sin conexión' } }] as [number, unknown] };
    const m = await withABox(document.body.appendChild(document.createElement('div')), failing);
    await m.find('sales-order-review').trigger('click');
    await flush();
    expect(document.activeElement?.getAttribute('data-testid')).toBe('sales-order-prices-failed');
  });
});
