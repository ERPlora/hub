// The carts and the orders hand their table the query they read with (BASE-F138): «Download» reads every cart or order
// with the search, the filters and the order the list has set, never the page on screen, the status in words.
import { downloadList, listQueryOf, offeredListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it } from 'vitest';

import { mountWithDownload } from '../../../../base/frontend/__tests__/list-download';
import { flush, mountCartCheckout } from '../__tests__/mount-cart-checkout';
import CartsPage from './CartsPage.vue';
import OrdersPage from './OrdersPage.vue';

describe('OrdersPage: the query of the list', () => {
  it('offers to download the orders with the search, the filters and the order it has set, never its page', async () => {
    const s = await mountWithDownload(mountCartCheckout, OrdersPage, { path: '/cart_checkout/orders', op: 'cart_checkout.order.list' });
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
    const s = await mountWithDownload(mountCartCheckout, CartsPage, { path: '/cart_checkout/carts', op: 'cart_checkout.cart.list' });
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
