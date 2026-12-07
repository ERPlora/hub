// Sales & POS → Sales, the «Payment» column (SALE-F28, SALE-F03): a sale charged with several methods says them all
// («Efectivo + Tarjeta», 126 px in the table's type): the column is never narrower than that; with less room it waits
// under the row instead of cutting it.
import { DataTable } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { mountSale } from '../__tests__/mount-sale';
import SalesPage from './SalesPage.vue';

describe('SalesPage: the Payment column', () => {
  it('keeps the room to read both methods of a split sale whole', async () => {
    const m = await mountSale(SalesPage, { path: '/sale/sales' });
    await m.live();
    const table = m.wrapper.findComponent(DataTable as unknown as Component);
    const columns = (table.props() as Record<string, unknown>).columns as Array<{ key: string; minWidth?: string }>;
    expect(columns.find((column) => column.key === 'payment_method_name')?.minWidth).toBe('9.5rem');
  });
});
