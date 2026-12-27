import ProductsPage from '../pages/ProductsPage.vue';
import { flush, mountInventory, ok, page, product, tableOf, UNITS, type ApiCall, type MountOptions } from './mount-inventory';

export const COFFEE = product();
export const MASSAGE = product({ id: 'p2', name: 'Massage', sku: 'SRV-1', product_type: 'service', tracks_stock: false, stock: '0.000', tracked_stock: null, price: 3000 });
export const OLD = product({ id: 'p3', name: 'Old wine', sku: 'OLD-1', needs_tax_setup: true, tax_category_key: null, is_active: true });
export const LIST = page([COFFEE, MASSAGE, OLD], 3);

/** The API of the page: units, the hub's stock setting; anything else answers `answer`. */
export function api(answer: (call: ApiCall) => Response = () => ok({})) {
  return (call: ApiCall): Response => {
    const path = call.url.split('?')[0];
    if (path === '/api/inventory/units') return ok(UNITS);
    if (path === '/api/inventory/config') return ok({ allow_sell_without_stock: false, low_stock_threshold: 10, track_stock: true });
    return answer(call);
  };
}

export async function setup(options: MountOptions = {}, answer?: (call: ApiCall) => Response) {
  const m = await mountInventory(ProductsPage, { path: '/inventory/products', api: api(answer), ...options });
  const call = await m.live();
  const { testid, table, prop } = tableOf(m);
  const rows = () => m.wrapper.findAll('[data-testid="inventory-products-row"]');
  async function act(actionId: string, row: unknown = product()) {
    table().vm.$emit('action', { actionId, row });
    await flush();
  }
  async function onNewStream(data: unknown) {
    await m.clock.advance(150);
    await m.result(m.net.lastStream(), 'inventory.product.list', data);
  }
  /** What the table's funnel applies (`v-model:filters`): the filters by name, as typed. */
  async function filter(values: Record<string, string>) {
    table().vm.$emit('update:filters', values);
    await flush();
  }
  return { ...m, call, testid, table, prop, rows, act, onNewStream, filter, show: (data: unknown, rev?: number) => m.result(call, 'inventory.product.list', data, rev) };
}
