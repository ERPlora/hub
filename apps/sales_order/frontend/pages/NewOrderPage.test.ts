import { DecimalInput } from '@erplora/ui/components';
import { AppPage, toastError, unsavedOn } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';

import CustomerHeader from '../components/CustomerHeader.vue';
import CustomerPicker from '../components/CustomerPicker.vue';
import DeliverModal from '../components/DeliverModal.vue';
import OrderBar from '../components/OrderBar.vue';
import OrderPanel from '../components/OrderPanel.vue';
import { ionValue } from '../../../../base/frontend/__tests__/mount-in-shell';
import { itReleasesOnLeave, pageEnters, pageLeft } from '../../../../base/frontend/__tests__/page-view';
import { type Answers, customerRow, flush, LOIN, mountSalesOrder, orderOut, page, PRODUCT_GONE, productRow, refusedAndClosed } from '../__tests__/mount-sales-order';
import NewOrderPage from './NewOrderPage.vue';

const PLAZA = customerRow();
const ARCOS = customerRow({ id: 'c2', name: 'Bar Los Arcos', tax_id: 'B46778890' });
const USUAL = { price_list: 'Tarifa Hostelería', last_order: null, rows: [productRow({ last_boxes: 10 }), LOIN] };
const CATALOG = { price_list: 'Tarifa Hostelería', rows: [productRow(), LOIN], total: 2, limit: 100, offset: 0, categories: [] };
const ANSWERS: Record<string, [number, unknown]> = {
  '/api/sales_order/usual': [200, USUAL],
  '/api/sales_order/catalog': [200, CATALOG],
  '/api/sales_order/customers': [200, { ...page([PLAZA]), recent: [] }],
  '/api/sales_order/prices': [200, { rows: [productRow(), LOIN] }],
};
const SAVES: Record<string, [number, unknown]> = { ...ANSWERS, '/api/sales_order/orders': [201, orderOut({ number: 'P-2026-0143' })] };

async function setup(path = '/sales_order/new', answers: Answers = ANSWERS) {
  const m = await mountSalesOrder(NewOrderPage, { path, answers, locale: 'es' });
  await m.live();
  await flush();
  const choose = async (customer = PLAZA) => {
    m.wrapper.findComponent(CustomerPicker).vm.$emit('choose', customer);
    await flush();
    await flush();
  };
  /** The customer chosen, with a case of beer in their order. */
  const withBeer = async () => {
    await choose();
    await m.find('sales-order-product-p1-quantity-plus').trigger('click');
    await flush();
  };
  /** Another screen opened over it, and this one again at `back`, as Ionic does it: the page stays mounted under the
   *  other one, told that it left once the address has moved on, and told that it is on view again back at `back`. */
  const awayAndBack = async (back: string) => {
    await m.router.push('/tax/settings');
    await flush();
    pageLeft(m.wrapper);
    await flush();
    await m.router.push(back);
    await flush();
    pageEnters(m.wrapper);
    await flush();
    await flush();
  };
  return { ...m, choose, withBeer, awayAndBack };
}

describe('NewOrderPage (SALES_ORDER-F01 to F06)', () => {
  it('starts by choosing the customer, then takes their order', async () => {
    const s = await setup();
    // The bar says the app, and the tab on screen adds «Nuevo pedido» after it.
    expect(s.wrapper.findComponent(AppPage).props('title')).toBe('Pedidos de venta');
    expect(s.wrapper.findComponent(CustomerPicker).exists()).toBe(true);
    await s.choose();
    expect(s.wrapper.findComponent(CustomerHeader).props()).toMatchObject({ customer: PLAZA, priceList: 'Tarifa Hostelería' });
    expect(s.find('sales-order-product-p1').exists()).toBe(true);
  });

  it('goes back to choosing the customer, keeping what was put down', async () => {
    const s = await setup();
    await s.choose();
    s.find('sales-order-product-p1-quantity-plus').trigger('click');
    await flush();
    s.wrapper.findComponent(CustomerHeader).vm.$emit('change');
    await flush();
    expect(s.wrapper.findComponent(CustomerPicker).exists()).toBe(true);
    await s.choose();
    expect(s.find('sales-order-line-p1').exists()).toBe(true);
  });

  it('prices what was put down again for the customer chosen instead, as it will be saved', async () => {
    const s = await setup('/sales_order/new', { ...ANSWERS, '/api/sales_order/prices': [200, { rows: [productRow({ price: 1680 })] }] });
    await s.choose();
    await s.find('sales-order-product-p1-quantity-plus').trigger('click');
    await flush();
    s.wrapper.findComponent(CustomerHeader).vm.$emit('change');
    await flush();
    await s.choose(ARCOS);
    expect(s.sent().filter((call) => call.path === '/api/sales_order/prices').at(-1)?.query).toEqual({ customer_id: 'c2', product_ids: 'p1', boxes: '1' });
    expect(s.find('sales-order-line-p1').text().replace(/\s+/g, ' ')).toContain('16,80 €');
  });

  it('keeps the customer of a pending order being changed', async () => {
    const s = await setup('/sales_order/new?change=o142', { ...ANSWERS, '/api/sales_order/orders/detail': [200, orderOut()] });
    await flush();
    expect(s.wrapper.findComponent(CustomerHeader).props('canChange')).toBe(false);
  });

  it('left open past midnight, moves the delivery nobody chose and the days to pay on to the new day', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-10T22:58:30Z'), toFake: ['Date', 'setInterval', 'clearInterval'] });
    try {
      const s = await setup('/sales_order/new', SAVES);
      await s.withBeer();
      vi.advanceTimersByTime(120_000);
      await flush();
      expect(s.wrapper.findComponent(DeliverModal).props('today')).toBe('2026-12-11');
      await s.find('sales-order-save').trigger('click');
      await flush();
      const saved = s.sent().find((call) => call.path === '/api/sales_order/orders' && call.method === 'POST');
      expect(saved?.body).toMatchObject({ delivery_date: '2026-12-14' });
    } finally {
      vi.useRealTimers();
    }
  });

  it('saves the order and is ready for the next customer', async () => {
    const s = await setup('/sales_order/new', SAVES);
    await s.withBeer();
    await s.find('sales-order-save').trigger('click');
    await flush();
    expect(s.sent().find((call) => call.path === '/api/sales_order/orders' && call.method === 'POST')?.body).toMatchObject({ customer_id: 'c1' });
    expect(s.wrapper.findComponent(CustomerPicker).exists()).toBe(true);
  });

  it('neither saves nor invoices an order while a discount is refused, «101» or «5,555», and saves the one put right', async () => {
    const s = await setup('/sales_order/new', SAVES);
    await s.withBeer();
    await s.find('sales-order-line-p1-discount').trigger('click');
    await flush();
    const field = () => s.wrapper.findComponent(DecimalInput);
    const posted = () => s.sent().filter((call) => call.path.startsWith('/api/sales_order/orders') && call.method === 'POST');
    for (const typed of ['10', '101', '10', '5,555']) {
      field().vm.$emit('update:modelValue', typed);
      await flush();
    }
    for (const typed of ['101', '5,555']) {
      field().vm.$emit('update:modelValue', typed);
      await flush();
      await s.find('sales-order-save').trigger('click');
      await s.find('sales-order-deliver').trigger('click');
      await flush();
      expect([posted(), s.wrapper.findComponent(DeliverModal).props('open')]).toEqual([[], false]);
      expect(field().props('errorText')).toBe('Escribe un descuento de 0 a 100, con dos decimales como mucho');
    }
    field().vm.$emit('update:modelValue', '5');
    await flush();
    await s.find('sales-order-save').trigger('click');
    await flush();
    expect(posted().map((call) => call.body)).toMatchObject([{ lines: [{ product_id: 'p1', discount: '5' }] }]);
  });

  it('delivers and invoices the order on screen, after weighing what is sold by weight', async () => {
    const done = orderOut({ status: 'invoiced', invoice_number: 'FACT-2026-000871' });
    const s = await setup('/sales_order/new', { ...ANSWERS, '/api/sales_order/orders/deliver': [200, done] });
    await s.choose();
    await s.find('sales-order-product-p17-quantity-plus').trigger('click');
    await flush();
    await s.find('sales-order-deliver').trigger('click');
    await flush();
    const modal = s.wrapper.findComponent(DeliverModal);
    expect(modal.props('open')).toBe(true);
    modal.props('draft').setKilos('p17', '5,2');
    modal.vm.$emit('confirm', { payment: 'cash', days: 30 });
    await flush();
    expect(s.sent().find((call) => call.path === '/api/sales_order/orders/deliver')?.body).toMatchObject({
      customer_id: 'c1',
      weights: [{ product_id: 'p17', kilos: '5.2' }],
      payment: 'cash',
    });
    expect(s.wrapper.findComponent(CustomerPicker).exists()).toBe(true);
  });

  it.each([
    ['beside the products', false],
    ['in its window, on a phone or a tablet', true],
  ])('opens the delivery of the next order without the notice of the one that could not be invoiced, from the order %s', async (_where, inWindow) => {
    const s = await setup('/sales_order/new', { ...SAVES, '/api/sales_order/orders/deliver': [409, { error: PRODUCT_GONE }] });
    const modal = () => s.wrapper.findComponent(DeliverModal);
    await s.withBeer();
    await s.find('sales-order-deliver').trigger('click');
    await flush();
    expect(await refusedAndClosed(s.wrapper)).toMatchObject(PRODUCT_GONE);

    await s.find('sales-order-save').trigger('click');
    await flush();
    await s.choose(ARCOS);
    await s.find('sales-order-product-p1-quantity-plus').trigger('click');
    if (inWindow) s.wrapper.findComponent(OrderBar).vm.$emit('review');
    await flush();
    const panel = s.wrapper.findAllComponents(OrderPanel).find((found) => Boolean(found.props('heading')) !== inWindow);
    panel?.vm.$emit('deliver');
    await flush();
    expect([modal().props('open'), modal().props('customerName'), modal().props('error')]).toEqual([true, 'Bar Los Arcos', null]);
  });

  it('left for another screen with its changes discarded, starts a new order on coming back', async () => {
    const s = await setup();
    await s.withBeer();
    await s.awayAndBack('/sales_order/new');
    expect(s.wrapper.findComponent(CustomerPicker).exists()).toBe(true);
    expect(unsavedOn(s.wrapper.findComponent(AppPage).element)).toBe(false);
    await s.choose();
    expect(s.find('sales-order-line-p1').exists()).toBe(false);
  });

  it('opens a pending order to change it', async () => {
    const s = await setup('/sales_order/new?change=o142', { ...ANSWERS, '/api/sales_order/orders/detail': [200, orderOut()] });
    await flush();
    expect(s.wrapper.findComponent(AppPage).props('title')).toBe('Pedidos de venta');
    expect(s.find('sales-order-panel-title').text()).toBe('Cambiar P-2026-0142');
    expect(s.find('sales-order-line-p1').exists()).toBe(true);
  });
});

describe('NewOrderPage: the order being changed is in the address (SALES_ORDER-F10)', () => {
  const CHANGE = '/sales_order/new?change=o142';
  const CHANGES = {
    ...ANSWERS,
    '/api/sales_order/orders/detail': [200, orderOut()],
    '/api/sales_order/orders/update': [200, orderOut()],
    '/api/sales_order/orders/deliver': [200, orderOut({ status: 'invoiced', invoice_number: 'FACT-2026-000871' })],
  } as Record<string, [number, unknown]>;
  async function changing(answers = CHANGES) {
    const s = await setup(CHANGE, answers);
    await flush();
    const address = () => s.router.currentRoute.value.fullPath;
    const goTo = async (path: string) => {
      await s.router.push(path);
      await flush();
      await flush();
    };
    return { ...s, address, goTo, title: () => s.find('sales-order-panel-title').text() };
  }

  it('stays there while it is on screen, so a reload opens it again', async () => {
    const s = await changing();
    expect([s.address(), s.title()]).toEqual([CHANGE, 'Cambiar P-2026-0142']);
  });

  it('leaves it once the order is saved', async () => {
    const s = await changing();
    await s.find('sales-order-save').trigger('click');
    await flush();
    expect(s.address()).toBe('/sales_order/new');
    expect(s.wrapper.findComponent(CustomerPicker).exists()).toBe(true);
  });

  it('leaves it once the order is delivered and invoiced', async () => {
    const s = await changing();
    s.wrapper.findComponent(DeliverModal).vm.$emit('confirm', { payment: 'cash', days: 30 });
    await flush();
    expect(s.address()).toBe('/sales_order/new');
  });

  it('starts a new order when the address stops naming it, but never throws away what is not saved', async () => {
    const s = await changing();
    await s.goTo('/sales_order/new');
    expect(s.wrapper.findComponent(CustomerPicker).exists()).toBe(true);

    await s.goTo(CHANGE);
    expect(s.title()).toBe('Cambiar P-2026-0142');
    await s.find('sales-order-product-p1-quantity-plus').trigger('click');
    await flush();
    await s.goTo('/sales_order/new');
    expect([s.address(), s.title()]).toEqual([CHANGE, 'Cambiar P-2026-0142']);
    // The order on screen is not read again over what was changed: it is saved with the box added.
    await s.find('sales-order-save').trigger('click');
    await flush();
    expect(s.sent().find((call) => call.path === '/api/sales_order/orders/update')?.body).toMatchObject({ lines: [{ product_id: 'p1', boxes: 11 }] });
  });

  it('does not bring an order that arrives once the address no longer names it', async () => {
    let arrive!: (order: Response) => void;
    const s = await setup('/sales_order/new', { ...CHANGES, '/api/sales_order/orders/detail': () => new Promise<Response>((resolve) => (arrive = resolve)) });
    await s.router.push(CHANGE);
    await flush();
    await s.router.push('/sales_order/new');
    arrive(Response.json(orderOut()));
    await flush();
    await flush();
    expect(s.wrapper.findComponent(CustomerPicker).exists()).toBe(true);
  });

  it('left for another screen with its changes discarded, is back as it was saved at its own address', async () => {
    const s = await changing();
    await s.find('sales-order-product-p1-quantity-plus').trigger('click');
    await flush();
    await s.awayAndBack(CHANGE);
    expect([s.address(), s.title()]).toEqual([CHANGE, 'Cambiar P-2026-0142']);
    await s.find('sales-order-save').trigger('click');
    await flush();
    expect(s.sent().find((call) => call.path === '/api/sales_order/orders/update')?.body).toMatchObject({ lines: [{ product_id: 'p1', boxes: 10 }] });
  });

  it('left for another screen with its changes discarded, starts a new order when opened again from the menu', async () => {
    const s = await changing();
    await s.find('sales-order-product-p1-quantity-plus').trigger('click');
    await flush();
    await s.awayAndBack('/sales_order/new');
    expect([s.address(), s.wrapper.findComponent(CustomerPicker).exists()]).toEqual(['/sales_order/new', true]);
  });

  it('keeps it under another screen, whose address is not its own', async () => {
    const s = await changing();
    await s.goTo('/sales_order/orders');
    expect([s.address(), s.title()]).toEqual(['/sales_order/orders', 'Cambiar P-2026-0142']);
  });

  it('a link to an order that no longer exists says so and leaves a new order', async () => {
    const gone = { error: { code: 'not_found', message: 'Este pedido ya no existe.' } };
    const s = await changing({ ...CHANGES, '/api/sales_order/orders/detail': [404, gone] });
    expect(vi.mocked(toastError).mock.calls).toEqual([['Este pedido ya no existe.']]);
    expect([s.address(), s.wrapper.findComponent(CustomerPicker).exists()]).toEqual(['/sales_order/new', true]);
  });

  it.each([
    ['changed', CHANGE],
    ['repeated', '/sales_order/new?repeat=o142'],
  ])('an order of a customer no longer there is not %s: it says so and leaves the orders on screen', async (_what, path) => {
    const s = await setup(path, { ...CHANGES, '/api/sales_order/customers': [200, { ...page([]), recent: [] }] });
    await flush();
    await flush();
    expect(vi.mocked(toastError).mock.calls.at(-1)).toEqual(['Este cliente ya no está disponible.']);
    expect(s.router.currentRoute.value.fullPath).toBe('/sales_order/orders');
  });

  itReleasesOnLeave(async () => {
    const s = await changing();
    const note = () => s.find('sales-order-note').element as Element & { value?: unknown };
    return { ...s, change: () => ionValue(note(), 'Leave it at the back door', 'ionInput'), shown: () => note().value, returned: flush };
  }, 'a note typed in its panel and discarded on the way out is gone, back at its own address');

  it('an order to repeat leaves the address once its lines are on screen: it is a new one', async () => {
    const s = await setup('/sales_order/new?repeat=o142', CHANGES);
    await flush();
    expect(s.router.currentRoute.value.fullPath).toBe('/sales_order/new');
    expect(s.find('sales-order-line-p1').exists()).toBe(true);
  });
});

describe('NewOrderPage: leaving an order not saved (BASE-F05)', () => {
  it('holds the screen while it has lines, also back on choosing the customer, and lets it go once saved', async () => {
    const s = await setup('/sales_order/new', SAVES);
    const holds = () => unsavedOn(s.wrapper.findComponent(AppPage).element);
    await s.choose();
    expect(holds()).toBe(false);
    await s.find('sales-order-product-p1-quantity-plus').trigger('click');
    await flush();
    expect(holds()).toBe(true);
    s.wrapper.findComponent(CustomerHeader).vm.$emit('change');
    await flush();
    expect(s.wrapper.findComponent(CustomerPicker).exists()).toBe(true);
    expect(holds()).toBe(true);
    await s.choose();
    await s.find('sales-order-save').trigger('click');
    await flush();
    expect(holds()).toBe(false);
  });
});
