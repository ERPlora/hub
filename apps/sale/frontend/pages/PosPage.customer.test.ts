// Sales & POS → Sell: the customer of the check on screen, followed live (TABLE-F32, CUSTOMER-F19). A customer put on the
// check or taken off it elsewhere (the table's window on the floor plan, another device) reaches the till at once, and
// the charge brings her; an answer that comes before the till's own link does not undo the customer it chose.
import { toastError } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { click, EMPLOYEE, MANAGER, settle } from '../__tests__/mount-sale';
import { CHECK, freshEachTest, LUCIA, LUCIA_CARD, setup, TWO } from '../__tests__/pos-page';
import { order } from '../components/pos/__tests__/fixtures';
import CartHeading from '../components/pos/CartHeading.vue';
import CheckFollower from '../components/pos/CheckFollower.vue';
import ParkSheet from '../components/pos/ParkSheet.vue';
import { CURRENT_CHECK_KEY } from '../composables/pos/useCurrentCheck';

freshEachTest();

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

describe('PosPage: «Charge» and the customer of the check', () => {
  it('right after choosing the customer, opens with the check as her own link left it, so it is not taken for a change made elsewhere', async () => {
    const s = await setup();
    await s.addProduct();
    let linked!: () => void;
    s.answerBy({
      '/api/customer/orders/link': () => new Promise<Response>((r) => (linked = () => r(Response.json({ order_id: 'o1', customer_id: 'c1' })))),
      '/api/sale/orders/detail': [200, order({ ...CHECK, version: 2 })],
    });
    s.wrapper.findComponent({ name: 'CustomerSearch' }).vm.$emit('update:modelValue', LUCIA);
    await click(s.find('pos-charge').element);
    const sheet = s.wrapper.findComponent({ name: 'CheckoutSheet' });
    expect(sheet.props('open')).toBe(false);
    linked();
    await settle();
    expect(sheet.props()).toMatchObject({ open: true, orderVersion: 2, customer: LUCIA });
  });

  it('the open sheet reads the customer another device put on the check', async () => {
    const s = await checkWithoutCustomer();
    await click(s.find('pos-charge').element);
    s.answerBy({
      '/api/customer/orders/customer': [200, { order_id: 'o1', customer_id: 'c1' }],
      '/api/customer/customers/detail': [200, LUCIA_CARD],
    });
    const sheet = s.wrapper.findComponent({ name: 'CheckoutSheet' });
    expect(await (sheet.props('readCustomer') as () => Promise<boolean>)()).toBe(true);
    await settle();
    expect(sheet.props('customer')).toEqual(CHECKOUT_LUCIA);
  });
});

describe('PosPage: the check on screen ended elsewhere, the new sale starts without its customer (CUSTOMER-F17)', () => {
  /** The till with Lucía's check `o1` on screen. */
  async function luciasCheck() {
    const s = await setup();
    await s.addProduct('p1', TWO);
    await s.chooseCustomer();
    expect(shownName(s)).toBe('Lucía');
    return s;
  }
  const endedElsewhere = (s: Awaited<ReturnType<typeof setup>>, status: 'completed' | 'voided') =>
    s.result('sale.order.get', order({ id: 'o1', version: 9, status, lines: [] }), { order_id: 'o1' }, 9);

  it.each(['completed', 'voided'] as const)('a check %s on another device leaves no customer, and the next sale links nobody', async (status) => {
    const s = await luciasCheck();
    await endedElsewhere(s, status);
    await settle();
    expect(localStorage.getItem(CURRENT_CHECK_KEY)).toBeNull();
    expect(shownName(s)).toBeNull();
    const before = s.writes().length;
    await s.addProduct('p1', order({ ...TWO, id: 'o2' }));
    expect(s.writes().slice(before).map(([path]) => path)).not.toContain('/api/customer/orders/link');
  });

  it('a check that no longer exists leaves no customer', async () => {
    const s = await luciasCheck();
    s.wrapper.findComponent(CheckFollower).vm.$emit('gone');
    await settle();
    expect(localStorage.getItem(CURRENT_CHECK_KEY)).toBeNull();
    expect(shownName(s)).toBeNull();
  });

  it('a check closed while the checkout sheet was open leaves no customer once the sheet closes', async () => {
    const s = await luciasCheck();
    await click(s.find('pos-charge').element);
    await endedElsewhere(s, 'completed');
    expect(shownName(s)).toBe('Lucía');
    s.wrapper.findComponent({ name: 'CheckoutSheet' }).vm.$emit('update:open', false);
    await settle();
    expect(shownName(s)).toBeNull();
  });

  it('charged whole here, or parked, leaves no customer either', async () => {
    const paid = await luciasCheck();
    await click(paid.find('pos-charge').element);
    paid.wrapper.findComponent({ name: 'CheckoutSheet' }).vm.$emit('charged', { id: 'sale-1' }, []);
    await settle();
    expect(shownName(paid)).toBeNull();

    const parked = await luciasCheck();
    parked.reply(TWO);
    parked.wrapper.findComponent(ParkSheet).vm.$emit('park', 'Ana');
    await settle();
    expect(shownName(parked)).toBeNull();
  });
});
