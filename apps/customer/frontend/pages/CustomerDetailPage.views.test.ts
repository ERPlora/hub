// The customer card's three views (WORKBOOK «Ficha de cliente»; CUSTOMER-F03, F19, F23): «Details», the default with
// no parameter in the address, and «Purchases» and «Orders», one table each filling the page. The view is in the
// address (`?view=purchases`), so a reload opens the same one, and switching views never adds a step to Back.
import { DataTable, ViewTabs } from '@erplora/ui/components';
import { AppPage } from '@erplora/ui/shell';
import { afterEach, describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { listFillProblems } from '../../../../frontend/testing/list-fill';
import { DETAIL } from '../__tests__/fixtures';
import { errorFrame, flush, ionValue, type MountOptions, mountCustomer, subId } from '../__tests__/mount-customer';
import CustomerFacts from '../components/CustomerFacts.vue';
import HealthPanel from '../components/HealthPanel.vue';
import LinkedOrders from '../components/LinkedOrders.vue';
import PurchaseHistory from '../components/PurchaseHistory.vue';
import CustomerDetailPage from './CustomerDetailPage.vue';

afterEach(() => {
  document.body.innerHTML = '';
});

const CARD = 'customer.customer.detail';
const CARD_PATH = '/customer/customers/c1';

async function setup(path = CARD_PATH, options: MountOptions = {}) {
  const m = await mountCustomer(CustomerDetailPage, { props: { id: 'c1' }, path, attachTo: document.body, ...options });
  const call = await m.live();
  const show = () => m.result(call, CARD, DETAIL);
  return { ...m, call, show };
}

type Mounted = Awaited<ReturnType<typeof setup>>;

const tabs = (m: Mounted) => m.wrapper.findComponent(ViewTabs as unknown as Component);
const shown = (m: Mounted) => (tabs(m).props() as { modelValue: string }).modelValue;
const tables = (m: Mounted) => m.wrapper.findAllComponents(DataTable as unknown as Component);
const layout = (m: Mounted) => m.wrapper.findComponent(AppPage).props('contentLayout');
// Stencil's slot patch hides the `textContent` of an ion-label under happy-dom: its markup, comments aside, is the label.
const label = (m: Mounted, testid: string) => m.inDoc(testid)?.querySelector('ion-label')?.innerHTML.replace(/<!--.*?-->/g, '');

describe('CustomerDetailPage: its views', () => {
  it('opens on «Details»: the data and the blocks of the card, with no table, as a detail page', async () => {
    const m = await setup();
    await m.show();
    expect(shown(m)).toBe('details');
    expect((tabs(m).props() as { views: { id: string }[] }).views.map((v) => v.id)).toEqual(['details', 'purchases', 'orders']);
    expect(m.wrapper.findComponent(CustomerFacts).exists()).toBe(true);
    expect(m.wrapper.findComponent(HealthPanel).exists()).toBe(true);
    expect(tables(m)).toHaveLength(0);
    expect(m.params('customer.purchase.list')).toHaveLength(0);
    expect(m.params('customer.order.list')).toHaveLength(0);
    expect(layout(m)).toBe('detail');
  });

  it('names its views «Details», «Purchases» and «Orders», and «Datos», «Compras» and «Pedidos» in Spanish', async () => {
    const m = await setup();
    await m.show();
    expect(m.inDoc('customer-detail-view')?.getAttribute('aria-label')).toBe('Details, purchases and orders');
    expect(['details', 'purchases', 'orders'].map((id) => label(m, `customer-detail-view-${id}`))).toEqual(['Details', 'Purchases', 'Orders']);
    const es = await setup(CARD_PATH, { locale: 'es' });
    await es.show();
    expect(es.inDoc('customer-detail-view')?.getAttribute('aria-label')).toBe('Datos, compras y pedidos');
    expect(['details', 'purchases', 'orders'].map((id) => label(es, `customer-detail-view-${id}`))).toEqual(['Datos', 'Compras', 'Pedidos']);
  });

  it('?view=purchases opens on the purchases alone, their table filling the page', async () => {
    const m = await setup(`${CARD_PATH}?view=purchases`);
    await m.show();
    expect(shown(m)).toBe('purchases');
    expect(tables(m)).toHaveLength(1);
    expect(m.wrapper.findComponent(PurchaseHistory).props('customerId')).toBe('c1');
    expect(m.wrapper.findComponent(LinkedOrders).exists()).toBe(false);
    expect(m.wrapper.findComponent(CustomerFacts).exists()).toBe(false);
    expect(m.inDoc('customer-detail-actions')).toBeNull();
    expect(m.params('customer.order.list')).toHaveLength(0);
    expect(listFillProblems(m.wrapper)).toEqual([]);
    expect(m.wrapper.findComponent(AppPage).props('title')).toBe('Ana García');
  });

  it('?view=orders opens on the linked orders alone, their table filling the page', async () => {
    const m = await setup(`${CARD_PATH}?view=orders`);
    await m.show();
    expect(shown(m)).toBe('orders');
    expect(tables(m)).toHaveLength(1);
    expect(m.wrapper.findComponent(LinkedOrders).props('customerId')).toBe('c1');
    expect(m.wrapper.findComponent(PurchaseHistory).exists()).toBe(false);
    expect(m.wrapper.findComponent(CustomerFacts).exists()).toBe(false);
    expect(m.params('customer.purchase.list')).toHaveLength(0);
    expect(listFillProblems(m.wrapper)).toEqual([]);
  });

  it.each([
    ['purchases', 'customer.purchase.list'],
    ['orders', 'customer.order.list'],
  ] as const)('the table of «%s» follows its list with the card from the start, in one stream, hidden until the card arrives', async (view, list) => {
    const m = await setup(`${CARD_PATH}?view=${view}`);
    expect(m.params(list)).toHaveLength(1);
    expect((m.inDoc('customer-detail-table') as HTMLElement).style.display).toBe('none');
    await m.show();
    await m.clock.advance(150);
    expect(m.net.streams).toHaveLength(1);
    expect(m.call.aborted()).toBe(false);
    expect((m.inDoc('customer-detail-table') as HTMLElement).style.display).toBe('');
  });

  it('switching views puts the view in the address without a step for Back, and «Details» leaves it clean', async () => {
    const m = await setup();
    await m.show();
    // Arrived from the list, as a tap on its row does.
    await m.router.push('/customer/customers');
    await m.router.push(CARD_PATH);
    await ionValue(m.inDoc('customer-detail-view'), 'purchases');
    expect(m.router.currentRoute.value.query).toEqual({ view: 'purchases' });
    expect(m.wrapper.findComponent(PurchaseHistory).exists()).toBe(true);
    await ionValue(m.inDoc('customer-detail-view'), 'orders');
    expect(m.router.currentRoute.value.query).toEqual({ view: 'orders' });
    await ionValue(m.inDoc('customer-detail-view'), 'details');
    expect(m.router.currentRoute.value.query).toEqual({});
    expect(m.wrapper.findComponent(CustomerFacts).exists()).toBe(true);
    m.router.back();
    await flush();
    expect(m.router.currentRoute.value.path).toBe('/customer/customers');
  });

  it('a card that is gone shows neither the views nor a table', async () => {
    const m = await setup(`${CARD_PATH}?view=purchases`);
    await m.show();
    m.call.push(errorFrame(subId(m.client, CARD), 'customer.customer_unavailable'));
    await flush();
    expect(tabs(m).exists()).toBe(false);
    expect(tables(m)).toHaveLength(0);
    expect(m.inDoc('customer-detail-gone')).not.toBeNull();
  });
});
