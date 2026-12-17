// Inventory → Products and Categories (INVENTORY-F04, F06): the sheet of a product and the window of a category open over
// their list with an address of their own (`open=<id>&modal=record`, kept by the table): a reload or a link opens them
// again, also when the product or the category is not on the page of the list, read by its id. Closing them takes them
// out of the address. The sheet of a product opens for whoever sees products; the window of a category, for whoever may
// change categories, as a tap on its row. Both carry «Copy link» and fill a phone's screen; «New category» is the usual
// sheet, empty and without an address, and a product's stock dialogs and its form have no address.
import { DataTable, FormModal } from '@erplora/ui/components';
import { afterEach, describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { category, EMPLOYEE, flush, mountInventory, ok, page, product, type ApiCall, type MountOptions } from '../__tests__/mount-inventory';
import { api, LIST } from '../__tests__/products-page';
import CategoryFormModal from '../components/CategoryFormModal.vue';
import ProductDetailModal from '../components/ProductDetailModal.vue';
import ProductFormModal from '../components/ProductFormModal.vue';
import StockModal from '../components/StockModal.vue';
import CategoriesPage from './CategoriesPage.vue';
import ProductsPage from './ProductsPage.vue';

afterEach(() => {
  document.body.innerHTML = '';
});

const PRODUCT_DETAIL = '/api/inventory/products/detail';
const CATEGORY_DETAIL = '/api/inventory/categories/detail';
const TEA = product({ id: 'p9', name: 'Tea', sku: 'TEA-1' });
const CATEGORIES = page([category(), category({ id: 'c2', name: 'Food', slug: 'food' })], 2, 25);
const DESSERTS = category({ id: 'c9', name: 'Desserts', slug: 'desserts' });

/** Answers the read of `path` with `record`. */
const reading = (path: string, record: unknown) => (call: ApiCall) => (call.url.split('?')[0] === path ? ok(record) : ok({}));

async function mount(component: Component, list: string, rows: unknown, options: MountOptions) {
  const m = await mountInventory(component, options);
  const call = await m.live();
  await m.result(call, list as never, rows);
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  /** The record the table keeps in the address. */
  const record = () => (table().props() as Record<string, unknown>).record;
  /** The reads of `path`, by the id they asked for. */
  const reads = (path: string) => m.calls(path).map((read) => m.query(read).id);
  return { ...m, call, table, record, reads };
}

describe('ProductsPage: the sheet of a product has its own address', () => {
  const setup = (options: MountOptions = {}) =>
    mount(ProductsPage, 'inventory.product.list', LIST, { path: '/inventory/products', api: api(reading(PRODUCT_DETAIL, TEA)), ...options });
  const sheet = (m: { wrapper: { findComponent: (c: Component) => { props: (name: string) => unknown } } }) => {
    const modal = m.wrapper.findComponent(ProductDetailModal);
    return [modal.props('open'), (modal.props('product') as { id: string } | null)?.id];
  };

  it('a tap on a row opens its sheet and names it to the table, which keeps it in the address; «Details» too', async () => {
    const s = await setup();
    s.table().vm.$emit('rowClick', LIST.rows[1]);
    await flush();
    expect([s.record(), ...sheet(s)]).toEqual(['p2', true, 'p2']);
    s.wrapper.findComponent(ProductDetailModal).vm.$emit('update:open', false);
    await flush();
    s.table().vm.$emit('action', { actionId: 'detail', row: LIST.rows[0] });
    await flush();
    expect([s.record(), ...sheet(s)]).toEqual(['p1', true, 'p1']);
    expect(s.reads(PRODUCT_DETAIL)).toEqual([]);
  });

  it('a link to a product that is not on the page of the list reads it by its id and opens its sheet, for whoever sees products', async () => {
    const s = await setup({ session: EMPLOYEE, path: '/inventory/products?open=p9&modal=record' });
    await flush();
    expect(s.reads(PRODUCT_DETAIL)).toEqual(['p9']);
    expect([s.record(), ...sheet(s)]).toEqual(['p9', true, 'p9']);
  });

  it('closing the sheet takes it out of the address; Back closes it', async () => {
    const s = await setup();
    s.table().vm.$emit('rowClick', LIST.rows[0]);
    await flush();
    s.wrapper.findComponent(ProductDetailModal).vm.$emit('update:open', false);
    await flush();
    expect([s.record(), sheet(s)[0]]).toEqual([null, false]);
    s.table().vm.$emit('rowClick', LIST.rows[0]);
    await flush();
    s.table().vm.$emit('update:record', null);
    await flush();
    expect(sheet(s)[0]).toBe(false);
  });

  it('the sheet shows the live row, and its stock buttons leave the address for their dialog', async () => {
    const s = await setup();
    s.table().vm.$emit('rowClick', LIST.rows[0]);
    await flush();
    await s.result(s.call, 'inventory.product.list', page([product({ stock: '9.000' }), ...LIST.rows.slice(1)], 3), 2);
    const modal = s.wrapper.findComponent(ProductDetailModal);
    expect((modal.props('product') as { stock: string }).stock).toBe('9.000');
    modal.vm.$emit('stock', 'receive');
    await flush();
    const stock = s.wrapper.findComponent(StockModal);
    expect([s.record(), modal.props('open'), stock.props('open'), (stock.props('product') as { stock: string }).stock]).toEqual([null, false, true, '9.000']);
  });

  it('the sheet carries «Copy link» and fills a phone; «Edit» opens the form without an address', async () => {
    const s = await setup();
    s.table().vm.$emit('rowClick', LIST.rows[0]);
    await flush();
    const form = s.wrapper.findComponent(ProductDetailModal).findComponent(FormModal);
    expect([form.props('copyLink'), form.props('phoneLayout')]).toEqual([true, 'fullscreen']);
    s.wrapper.findComponent(ProductDetailModal).vm.$emit('update:open', false);
    await flush();
    s.table().vm.$emit('action', { actionId: 'edit', row: LIST.rows[0] });
    await flush();
    expect([s.record(), s.wrapper.findComponent(ProductFormModal).props('open')]).toEqual([null, true]);
  });
});

describe('CategoriesPage: the window of a category has its own address', () => {
  const setup = (options: MountOptions = {}) =>
    mount(CategoriesPage, 'inventory.category.list', CATEGORIES, { path: '/inventory/categories', api: reading(CATEGORY_DETAIL, DESSERTS), ...options });
  const shown = (m: { wrapper: { findComponent: (c: Component) => { props: (name: string) => unknown } } }) => {
    const modal = m.wrapper.findComponent(CategoryFormModal);
    return [modal.props('open'), modal.props('category')];
  };

  it('a tap on a row, or its «Edit», opens its window and names it to the table, which keeps it in the address', async () => {
    const s = await setup();
    s.table().vm.$emit('rowClick', CATEGORIES.rows[1]);
    await flush();
    expect([s.record(), ...shown(s)]).toEqual(['c2', true, CATEGORIES.rows[1]]);
    s.wrapper.findComponent(CategoryFormModal).vm.$emit('update:open', false);
    await flush();
    expect(s.record()).toBeNull();
    s.table().vm.$emit('action', { actionId: 'edit', row: CATEGORIES.rows[0] });
    await flush();
    expect([s.record(), ...shown(s)]).toEqual(['c1', true, CATEGORIES.rows[0]]);
    expect(s.reads(CATEGORY_DETAIL)).toEqual([]);
  });

  it('a link to a category that is not on the page of the list reads it by its id and opens it', async () => {
    const s = await setup({ path: '/inventory/categories?open=c9&modal=record' });
    await flush();
    expect(s.reads(CATEGORY_DETAIL)).toEqual(['c9']);
    expect([s.record(), ...shown(s)]).toEqual(['c9', true, DESSERTS]);
  });

  it('who may not change categories gets no window from a link, and nothing is read', async () => {
    const s = await setup({ session: EMPLOYEE, path: '/inventory/categories?open=c1&modal=record' });
    await flush();
    expect(s.wrapper.findComponent(CategoryFormModal).exists()).toBe(false);
    expect([s.record(), s.reads(CATEGORY_DETAIL)]).toEqual([null, []]);
  });

  it('the window carries «Copy link» and fills a phone; «New category» is the sheet without it and without an address', async () => {
    const s = await setup();
    const form = () => s.wrapper.findComponent(CategoryFormModal).findComponent(FormModal);
    s.table().vm.$emit('rowClick', CATEGORIES.rows[0]);
    await flush();
    expect([form().props('copyLink'), form().props('phoneLayout')]).toEqual([true, 'fullscreen']);
    s.wrapper.findComponent(CategoryFormModal).vm.$emit('update:open', false);
    await flush();
    s.table().vm.$emit('add');
    await flush();
    expect([...shown(s), form().props('copyLink'), form().props('phoneLayout'), s.record()]).toEqual([true, null, false, 'sheet', null]);
  });
});
