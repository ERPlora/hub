// The carts and the orders hand their table the query they read with (BASE-F138): «Download» reads every cart or order
// with the search, the filters and the order the list has set, never the page on screen, the status in words.
import { DataTable } from '@erplora/ui/components';
import type { OpName } from '@erplora/ui/sdk';
import { downloadList, listQueryOf, offeredListTools, provideListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { flush, mountCartCheckout, page } from '../__tests__/mount-cart-checkout';
import CartsPage from './CartsPage.vue';
import OrdersPage from './OrdersPage.vue';

/** `screen` at `path` with the shell's «Download», its list `op` answered empty. */
async function setup(screen: Component, path: string, op: OpName) {
  const exportList = vi.fn(async () => {});
  const m = await mountCartCheckout(screen, { path, provide: provideListTools({ exportList }) });
  await m.live();
  await m.result(op, page([]));
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  return { ...m, table, exportList };
}

describe('OrdersPage: the query of the list', () => {
  it('offers to download the orders with the search, the filters and the order it has set, never its page', async () => {
    const s = await setup(OrdersPage, '/cart_checkout/orders', 'cart_checkout.order.list');
    s.table().vm.$emit('filtersChange', { status: 'paid', total_amount_from: '10' });
    s.table().vm.$emit('update:search', ' OS- ');
    await flush();

    expect(offeredListTools(s.wrapper)).toContain('download');
    const params = { status: 'paid', total_amount_min: 1000, search: 'OS-', sort: '-created_at' };
    expect(listQueryOf(s.wrapper)).toEqual({ operation: 'cart_checkout.order.list', params });
    const request = await downloadList(s.wrapper, 'xlsx');
    expect(s.exportList).toHaveBeenCalledWith(request);
    expect(request).toMatchObject({ operation: 'cart_checkout.order.list', params, format: 'xlsx' });
    expect(request.columns.find((column) => column.key === 'status')?.options).toMatchObject({ paid: 'Paid', failed: 'Failed' });
  });
});

describe('CartsPage: the query of the list', () => {
  it('offers to download the carts with the search, the filters and the order it has set, never its page', async () => {
    const s = await setup(CartsPage, '/cart_checkout/carts', 'cart_checkout.cart.list');
    s.table().vm.$emit('filtersChange', { status: 'abandoned', customer_email: 'ana@' });
    s.table().vm.$emit('update:search', 'ana');
    await flush();

    expect(offeredListTools(s.wrapper)).toContain('download');
    const params = { status: 'abandoned', customer_email: 'ana@', search: 'ana', sort: '-created_at' };
    expect(listQueryOf(s.wrapper)).toEqual({ operation: 'cart_checkout.cart.list', params });
    const request = await downloadList(s.wrapper, 'pdf');
    expect(request).toMatchObject({ operation: 'cart_checkout.cart.list', params, format: 'pdf' });
    expect(request.columns.find((column) => column.key === 'status')?.options).toMatchObject({ abandoned: 'Abandoned' });
  });
});
