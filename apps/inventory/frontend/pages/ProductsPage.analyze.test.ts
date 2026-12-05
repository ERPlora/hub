// «Analyze» of Products: a new report with the products and the filters the list has set, for whoever may ask for
// reports while Reports is on.
import { describe, expect, it } from 'vitest';

import { flush, MANAGER, page } from '../__tests__/mount-inventory';
import { LIST, setup } from '../__tests__/products-page';
import { analyze, withReports, withReportsOff } from '../../../../base/frontend/__tests__/analyze';
import { accessibleName } from '../../../../base/frontend/__tests__/mount-base';

describe('ProductsPage: «Analyze»', () => {
  const button = (s: Awaited<ReturnType<typeof setup>>) => s.testid('inventory-products-analyze');

  it('is in the toolbar with Reports on and the permission to ask for reports, and not otherwise', async () => {
    expect(accessibleName(button(await setup({ session: withReports(MANAGER) })).element)).toBe('Analyze');
    expect(button(await setup({ session: withReportsOff(MANAGER) })).exists()).toBe(false);
    expect(button(await setup({ session: MANAGER })).exists()).toBe(false);
  });

  it('opens a new report with the products, their filters and their search, without the sort or the page', async () => {
    const s = await setup({ session: withReports(MANAGER) });
    await s.show(page(LIST.rows, 120));
    await s.testid('inventory-products-page-next').trigger('click');
    s.table().vm.$emit('sortChange', { sort: 'price', dir: 'desc' });
    s.table().vm.$emit('update:search', ' caf ');
    await flush();
    await s.filter({ sku: 'CAF', price_min: '2,20', status: 'needs_tax_setup' });
    expect(await analyze(s, 'inventory-products-analyze')).toEqual({
      sources: [{ key: 'products', params: { sku: 'CAF', price_min: 220, status: 'needs_tax_setup', search: 'caf' } }],
      path: '/reports/reports/r-1',
    });
  });
});
