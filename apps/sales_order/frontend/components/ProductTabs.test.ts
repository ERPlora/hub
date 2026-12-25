import { EmptyState } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';
import { ref } from 'vue';

import { useOrderDraft } from '../composables/useOrderDraft';
import type { Products } from '../composables/useProducts';
import type { CatalogOut, UsualOut } from '../operations';
import { COLA, flush, LOIN, mountSalesOrder, productRow } from '../__tests__/mount-sales-order';
import ProductTabs from './ProductTabs.vue';

const BEER = productRow({ last_boxes: 10 });
const LAST = { id: 'o137', number: 'P-2026-0137', created_at: '2026-12-03T10:00:00Z', lines: [{ product_id: 'p1', boxes: 10 }, { product_id: 'p5', boxes: 4 }] };

function products(usual: Partial<UsualOut> = {}, catalog: Partial<CatalogOut> = {}) {
  const calls: unknown[] = [];
  const fake = {
    usual: ref<UsualOut>({ price_list: null, last_order: LAST, rows: [BEER, COLA], ...usual }),
    catalog: ref<CatalogOut>({ price_list: null, rows: [BEER, COLA, LOIN], total: 3, limit: 100, offset: 0, categories: [{ id: 'cat-fresh', name: 'Frescos' }], ...catalog }),
    status: ref('ready'),
    error: ref(null),
    hasMore: ref(false),
    find: async (query: unknown) => {
      calls.push(query);
    },
    more: async () => {
      calls.push('more');
    },
    retry: async () => {
      calls.push('retry');
    },
  };
  return { fake: fake as unknown as Products, calls };
}

async function setup(given = products()) {
  const draft = useOrderDraft('2026-12-10');
  const m = await mountSalesOrder(ProductTabs, { props: { products: given.fake, draft }, locale: 'es' });
  // The rows follow the business's money: without rows on screen nothing opens the stream.
  await m.live().catch(() => undefined);
  await flush();
  const tab = async (value: string) => {
    const segment = m.find('sales-order-products-tabs');
    (segment.element as HTMLElement & { value: string }).value = value;
    segment.element.dispatchEvent(new CustomEvent('ionChange', { detail: { value } }));
    await flush();
  };
  return { ...m, draft, calls: given.calls, tab };
}

describe('ProductTabs (SALES_ORDER-F02, F03)', () => {
  it('opens on what the customer usually orders, and repeats the last order at today’s prices', async () => {
    const s = await setup();
    expect(s.find('sales-order-repeat-meta').text()).toBe('3 dic · 2 líneas');
    await s.find('sales-order-repeat').trigger('click');
    await flush();
    expect(s.draft.linesIn()).toEqual([
      { product_id: 'p1', boxes: 10, discount: null },
      { product_id: 'p5', boxes: 4, discount: null },
    ]);
  });

  it('a customer with nothing ordered yet is sent to the catalog', async () => {
    const s = await setup(products({ last_order: null, rows: [] }));
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('Aún no ha pedido nada');
    await s.find('sales-order-see-catalog').trigger('click');
    await flush();
    expect(s.find('sales-order-product-p17').exists()).toBe(true);
  });

  it('shows the catalog by category', async () => {
    const s = await setup();
    await s.tab('catalog');
    expect(s.wrapper.findAll('[data-testid^="sales-order-category-"]').map((chip) => chip.text())).toEqual(['Todo', 'Frescos']);
    await s.find('sales-order-category-cat-fresh').trigger('click');
    expect(s.calls).toEqual([{ category: 'cat-fresh' }]);
  });

  it('searches everything, and says when nothing matches', async () => {
    const s = await setup(products({}, { rows: [], total: 0 }));
    await s.tab('search');
    const bar = s.find('sales-order-product-search');
    (bar.element as HTMLElement & { value: string }).value = 'gambas';
    bar.element.dispatchEvent(new CustomEvent('ionInput', { detail: { value: 'gambas' } }));
    await flush();
    expect(s.calls).toEqual([{ search: 'gambas' }]);
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('Nada coincide con «gambas»');
  });

  it('says when the products could not be read, with «Retry»', async () => {
    const given = products();
    (given.fake.status as unknown as { value: string }).value = 'error';
    const s = await setup(given);
    await s.find('sales-order-products-retry').trigger('click');
    expect(s.calls).toEqual(['retry']);
  });
});
