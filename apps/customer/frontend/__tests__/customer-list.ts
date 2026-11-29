// What the tests of the customer list page share: a row of the list, a page of rows, and `setup()`, which mounts the
// page and follows its list.
import { DataTable } from '@erplora/ui/components';
import type { Component } from 'vue';

import CustomerListPage from '../pages/CustomerListPage.vue';
import { flush, type MountOptions, mountCustomer } from './mount-customer';

export const row = (id: string, name: string, extra: Record<string, unknown> = {}) => ({
  id,
  name,
  email: `${id}@x.es`,
  phone: '+34600111222',
  tax_id: '',
  company_name: '',
  lifecycle_stage: 'active',
  source: 'walk_in',
  is_active: true,
  total_purchases: 2,
  total_spent: 4550,
  last_purchase_at: null,
  ...extra,
});
export const PAGE = { rows: [row('c1', 'Ana García'), row('c2', 'Luis', { lifecycle_stage: 'vip' })], total: 2, limit: 50, offset: 0 };
export const EMPTY = { rows: [], total: 0, limit: 50, offset: 0 };
export const LIST = 'customer.customer.list';

export async function setup(options: MountOptions = {}) {
  const m = await mountCustomer(CustomerListPage, { attachTo: document.body, ...options });
  const call = await m.live();
  const testid = (id: string) => m.wrapper.find(`[data-testid="${id}"]`);
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const rows = () => m.wrapper.findAll('[data-testid="customer-list-row"]');
  const show = (page: unknown, rev?: number) => m.result(call, LIST, page, rev);
  async function showOnNewStream(page: unknown) {
    await m.clock.advance(150);
    await m.result(m.net.lastStream(), LIST, page);
  }
  async function search(text: string) {
    const bar = testid('customer-list-search').element as HTMLElement & { value?: string };
    bar.value = text;
    bar.dispatchEvent(new CustomEvent('ionInput', { detail: { value: text } }));
    await flush();
  }
  async function filter(values: Record<string, string>) {
    table().vm.$emit('update:filters', values);
    await flush();
  }
  return { ...m, call, testid, table, prop, rows, show, showOnNewStream, search, filter };
}
