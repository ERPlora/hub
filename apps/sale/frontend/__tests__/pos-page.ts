// Test helper of Sell: the page mounted with the till settings read, a product added from the catalogue, and the
// checks and the customer its tests share. Every test file that imports it mounts the page with the checkout sheet,
// the document window and Customers' search replaced by the pieces of `pos-page-stubs.ts`.
import { afterEach, beforeEach, vi } from 'vitest';

import PosCatalog from '../components/pos/PosCatalog.vue';
import { line, memoryStorage, order, product, settings } from '../components/pos/__tests__/fixtures';
import PosPage from '../pages/PosPage.vue';
import { MANAGER, mountSale, settle } from './mount-sale';

vi.mock('../components/checkout/CheckoutSheet.vue', async () => (await import('./pos-page-stubs')).CHECKOUT_SHEET);
vi.mock('../components/document/DocumentModal.vue', async () => (await import('./pos-page-stubs')).DOCUMENT_MODAL);
// Only the search is replaced: the till reads a linked card with the module's own `snapshotOf`.
vi.mock('../../../customer/frontend/components/CustomerSearch.vue', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...(await import('./pos-page-stubs')).CUSTOMER_SEARCH,
}));

/** Every test starts on a device that keeps nothing, and the globals a test stubs go with it. */
export function freshEachTest(): void {
  beforeEach(() => vi.stubGlobal('localStorage', memoryStorage()));
  afterEach(() => {
    vi.unstubAllGlobals();
  });
}

export const CHECK = order({ id: 'o1', version: 1, lines: [line({ id: 'l1', product_id: 'p1' })] });
export const TWO = order({ id: 'o1', version: 2, lines: [line({ id: 'l1' }), line({ id: 'l2', product_id: 'p2', name: 'Tea' })] });
export const LUCIA = {
  customer_id: 'c1',
  customer_name: 'Lucía',
  customer_tax_id: '',
  customer_address: '',
  customer_country: 'ES',
};
/** Lucía's card as Customers reads it whole (`customer.customer.detail`). */
export const LUCIA_CARD = {
  id: 'c1',
  name: 'Lucía',
  company_name: '',
  tax_id: '',
  address: 'Calle Mayor 1',
  postal_code: '28001',
  city: 'Madrid',
  country: 'ES',
};

export async function setup(
  options: { settings?: Parameters<typeof settings>[0]; session?: typeof MANAGER; locale?: 'en' | 'es'; ready?: boolean; path?: string } = {},
) {
  const m = await mountSale(PosPage, { session: options.session, locale: options.locale, path: options.path });
  await m.live();
  if (options.ready !== false) await m.result('sale.pos_settings.get', settings(options.settings));
  const component = <T>(c: T) => m.wrapper.findComponent(c as never);
  const writes = () => m.sent().filter((c) => c.method === 'POST').map((c) => [c.path, c.body]);
  /** Every POST answers `body`. */
  const reply = (body: unknown) => m.net.onApi(() => Response.json(body));
  async function addProduct(id = 'p1', answer = CHECK) {
    reply(answer);
    m.wrapper.findComponent(PosCatalog).vm.$emit('add', product({ id }));
    await settle();
    await m.reopen();
  }
  /** `customer` (Lucía unless a test says another) chosen in Customers' search, her link to the check answered. */
  async function chooseCustomer(customer: typeof LUCIA = LUCIA) {
    reply({ order_id: 'o1', customer_id: customer.customer_id });
    m.wrapper.findComponent({ name: 'CustomerSearch' }).vm.$emit('update:modelValue', customer);
    await settle();
  }
  return { ...m, component, writes, reply, addProduct, chooseCustomer };
}
