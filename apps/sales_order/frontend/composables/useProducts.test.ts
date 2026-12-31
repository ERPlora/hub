import { describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { COLA, flush, LOIN, mountSalesOrder, productRow } from '../__tests__/mount-sales-order';
import { useProducts } from './useProducts';

const USUAL = { price_list: 'Tarifa Hostelería', last_order: null, rows: [productRow({ last_boxes: 10 })] };
const catalogPage = (rows = [productRow(), LOIN], total = rows.length, offset = 0) => ({
  price_list: 'Tarifa Hostelería',
  rows,
  total,
  limit: 100,
  offset,
  categories: [{ id: 'cat-fresh', name: 'Frescos' }],
});

async function setup(answers: Record<string, [number, unknown]> = {}) {
  const customer = ref<string | null>('c1');
  let products!: ReturnType<typeof useProducts>;
  const Host = defineComponent({
    setup() {
      products = useProducts(customer);
      return () => h('div');
    },
  });
  const m = await mountSalesOrder(Host, {
    answers: { '/api/sales_order/usual': [200, USUAL], '/api/sales_order/catalog': [200, catalogPage()], ...answers },
  });
  await flush();
  return { ...m, customer, products: () => products };
}

/** «Retry» once the products can be read again. */
async function retryOnceBack(s: Awaited<ReturnType<typeof setup>>): Promise<void> {
  s.answerBy({ '/api/sales_order/usual': [200, USUAL], '/api/sales_order/catalog': [200, catalogPage()] });
  await s.products().retry();
  await flush();
}

describe('useProducts (SALES_ORDER-F02, F03)', () => {
  it('reads what the customer usually orders and the catalog once, priced for them', async () => {
    const s = await setup();
    const products = s.products();
    expect([products.status.value, products.usual.value?.rows.length, products.catalog.value?.rows.length, products.priceList.value]).toEqual([
      'ready',
      1,
      2,
      'Tarifa Hostelería',
    ]);
    expect(s.sent().map((call) => [call.path, call.query.customer_id])).toEqual([
      ['/api/sales_order/usual', 'c1'],
      ['/api/sales_order/catalog', 'c1'],
    ]);
  });

  it('reads the catalog again for a category or a search', async () => {
    const s = await setup();
    await s.products().find({ category: 'cat-fresh', search: 'lomo' });
    await flush();
    expect(s.sent().at(-1)?.query).toEqual({ customer_id: 'c1', category_id: 'cat-fresh', search: 'lomo', limit: '100', offset: '0' });
  });

  it('starts the next customer’s catalog on «All», not on the search made for the one before', async () => {
    const s = await setup();
    await s.products().find({ search: 'tonic' });
    await flush();
    s.customer.value = 'c2';
    await flush();
    expect(s.sent().at(-1)).toMatchObject({ path: '/api/sales_order/catalog', query: { customer_id: 'c2', limit: '100', offset: '0' } });
    expect(s.sent().at(-1)?.query).not.toHaveProperty('search');
    expect(s.products().query.value).toEqual({});
  });

  it('reads the same category again on retry', async () => {
    const s = await setup();
    s.answerBy({ '/api/sales_order/catalog': [503, { error: { code: 'base.unavailable', message: 'Down' } }] });
    await s.products().find({ category: 'cat-fresh' });
    await flush();
    expect(s.products().status.value).toBe('error');
    await retryOnceBack(s);
    expect(s.sent().at(-1)?.query).toEqual({ customer_id: 'c1', category_id: 'cat-fresh', limit: '100', offset: '0' });
  });

  it('shows the answer to the last list asked for, also when the answer to an earlier one arrives after it', async () => {
    const s = await setup();
    let release!: () => void;
    const late = new Promise<void>((resolve) => (release = resolve));
    s.answerBy({
      '/api/sales_order/catalog': async () => {
        await late;
        return Response.json(catalogPage([COLA]));
      },
    });
    const search = s.products().find({ search: 'cola' });
    await flush();
    s.answerBy({ '/api/sales_order/catalog': [200, catalogPage()] });
    await s.products().find({});
    release();
    await search;
    await flush();
    expect(s.products().catalog.value?.rows.map((row) => row.product_id)).toEqual(['p1', 'p17']);
  });

  it('keeps the price list of a customer who has ordered nothing while a search or a category finds nothing', async () => {
    const none = { ...catalogPage([]), price_list: null };
    const s = await setup({ '/api/sales_order/usual': [200, { price_list: null, last_order: null, rows: [] }] });
    s.answerBy({ '/api/sales_order/catalog': [200, none] });
    await s.products().find({ search: 'xyzw' });
    await flush();
    expect([s.products().catalog.value?.rows, s.products().priceList.value]).toEqual([[], 'Tarifa Hostelería']);

    // It is this customer's: the next one, in no list, has none.
    s.answerBy({ '/api/sales_order/usual': [200, { price_list: null, last_order: null, rows: [] }], '/api/sales_order/catalog': [200, none] });
    s.customer.value = 'c2';
    await flush();
    expect([s.products().status.value, s.products().priceList.value]).toEqual(['ready', null]);
  });

  it('does not say the price list of the customer before when the next one’s products cannot be read', async () => {
    const s = await setup();
    s.answerBy({ '/api/sales_order/usual': [503, { error: { code: 'base.unavailable', message: 'Down' } }] });
    s.customer.value = 'c2';
    await flush();
    expect([s.products().status.value, s.products().priceList.value]).toEqual(['error', null]);
  });

  it('says when the products could not be read, and reads them again on retry', async () => {
    const s = await setup({ '/api/sales_order/usual': [503, { error: { code: 'base.unavailable', message: 'Down' } }] });
    expect(s.products().status.value).toBe('error');
    await retryOnceBack(s);
    expect(s.products().status.value).toBe('ready');
  });

  it('adds the next page of a catalog longer than a hundred', async () => {
    const s = await setup({ '/api/sales_order/catalog': [200, catalogPage([productRow()], 2)] });
    s.answerBy({ '/api/sales_order/catalog': [200, catalogPage([LOIN], 2, 1)] });
    await s.products().more();
    await flush();
    expect(s.products().catalog.value?.rows.map((row) => row.product_id)).toEqual(['p1', 'p17']);
    expect(s.products().hasMore.value).toBe(false);
  });
});
