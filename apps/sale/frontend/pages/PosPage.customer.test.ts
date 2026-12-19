// Sales & POS → Sell: the customer of the check on screen, followed live (TABLE-F32, CUSTOMER-F19). A customer put on the
// check or taken off it elsewhere (the table's window on the floor plan, another device) reaches the till at once, and
// the charge brings her; an answer that comes before the till's own link does not undo the customer it chose.
import { toastError } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { click, EMPLOYEE, MANAGER, settle } from '../__tests__/mount-sale';
import { freshEachTest, LUCIA, setup } from '../__tests__/pos-page';
import CartHeading from '../components/pos/CartHeading.vue';

freshEachTest();

/** Lucía's card as Customers reads it whole (`customer.customer.detail`). */
const LUCIA_CARD = {
  id: 'c1',
  name: 'Lucía',
  company_name: '',
  tax_id: '',
  address: 'Calle Mayor 1',
  postal_code: '28001',
  city: 'Madrid',
  country: 'ES',
};
/** What the charge gets: her tax details, with the address as one line. */
const CHECKOUT_LUCIA = { ...LUCIA, display_name: 'Lucía', customer_address: 'Calle Mayor 1, 28001 Madrid, Spain' };

const shownName = (s: Awaited<ReturnType<typeof setup>>) => s.wrapper.findComponent(CartHeading).props('customerName');

/** The till with check `o1` on screen, its customer followed live and read as none at first. */
async function checkWithoutCustomer(options: Parameters<typeof setup>[0] = {}) {
  const s = await setup(options);
  await s.addProduct();
  await s.result('customer.order.customer', { order_id: 'o1', customer_id: null }, { order_id: 'o1' });
  await settle();
  return s;
}

describe('PosPage: the customer of the check, followed live', () => {
  it('follows the customer of the check on screen, and only while there is one', async () => {
    const s = await setup();
    expect(s.params('customer.order.customer')).toEqual([]);
    await s.addProduct();
    expect(s.params('customer.order.customer')).toEqual([{ order_id: 'o1' }]);
  });

  it('without the right to read customers, the customer of the check is not followed', async () => {
    const s = await setup({ session: { ...MANAGER, permissions: MANAGER.permissions.filter((p) => p !== 'customer.view') } });
    await s.addProduct();
    expect(s.params('customer.order.customer')).toEqual([]);
  });

  it('a customer put on the check elsewhere shows on the till at once, and «Charge» brings her (hub#3870)', async () => {
    const s = await checkWithoutCustomer();
    expect(shownName(s)).toBeNull();
    s.answerBy({ '/api/customer/customers/detail': [200, LUCIA_CARD] });
    await s.result('customer.order.customer', { order_id: 'o1', customer_id: 'c1' }, { order_id: 'o1' }, 2);
    await settle();
    expect(s.sent().some((c) => c.path === '/api/customer/customers/detail' && c.query.id === 'c1')).toBe(true);
    expect(shownName(s)).toBe('Lucía');
    await click(s.find('pos-charge').element);
    expect(s.wrapper.findComponent({ name: 'CheckoutSheet' }).props('customer')).toEqual(CHECKOUT_LUCIA);
  });

  it('an employee sees it too', async () => {
    const s = await checkWithoutCustomer({ session: EMPLOYEE });
    s.answerBy({ '/api/customer/customers/detail': [200, LUCIA_CARD] });
    await s.result('customer.order.customer', { order_id: 'o1', customer_id: 'c1' }, { order_id: 'o1' }, 2);
    await settle();
    expect(shownName(s)).toBe('Lucía');
  });

  it('the customer taken off the check elsewhere, or whose card was deleted, leaves the till at once', async () => {
    const s = await setup();
    await s.addProduct();
    await s.chooseCustomer();
    await s.result('customer.order.customer', { order_id: 'o1', customer_id: 'c1' }, { order_id: 'o1' });
    await settle();
    expect(shownName(s)).toBe('Lucía');
    await s.result('customer.order.customer', { order_id: 'o1', customer_id: null }, { order_id: 'o1' }, 2);
    await settle();
    expect(shownName(s)).toBeNull();
  });

  it('an answer from before the till linked the customer it chose does not take her off', async () => {
    const s = await setup();
    await s.chooseCustomer();
    await s.addProduct();
    await s.result('customer.order.customer', { order_id: 'o1', customer_id: null }, { order_id: 'o1' });
    await settle();
    expect(shownName(s)).toBe('Lucía');
    // Its own link heard back: the till already shows her, so the card is not read again.
    await s.result('customer.order.customer', { order_id: 'o1', customer_id: 'c1' }, { order_id: 'o1' }, 2);
    await settle();
    expect(shownName(s)).toBe('Lucía');
    expect(s.sent().some((c) => c.path === '/api/customer/customers/detail')).toBe(false);
  });

  it('a card that cannot be read is said, and the till keeps what it showed', async () => {
    const s = await checkWithoutCustomer({ locale: 'es' });
    s.answerBy({ '/api/customer/customers/detail': [500, { error: { code: 'internal_error', message: 'boom' } }] });
    await s.result('customer.order.customer', { order_id: 'o1', customer_id: 'c1' }, { order_id: 'o1' }, 2);
    await settle();
    expect(toastError).toHaveBeenCalledWith('No se ha podido leer el cliente de la cuenta. Vuelve a elegirlo si la venta lo necesita.');
    expect(shownName(s)).toBeNull();
  });
});
