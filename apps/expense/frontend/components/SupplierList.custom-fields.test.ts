// The business's own fields in Suppliers (EXPENSE-F11): the list filters by them and writes them in its download, and
// the window it opens shows the supplier's.
import { DataTable } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { flush, mountExpense } from '../__tests__/mount-expense';
import SupplierFormModal from './SupplierFormModal.vue';
import SupplierList from './SupplierList.vue';

const row = (id: string, name: string, field_type: string) => ({
  id, entity: 'expense.supplier', name, field_type, options: [], is_required: false, sort_order: 0, is_active: true,
});
const SUPPLIER = {
  id: 's1', name: 'Iberdrola', tax_id: 'A95758389', expense_count: 3, created_at: '2026-01-01', updated_at: '2026-01-01', field_values: { contact: 'Ana' },
};

async function setup() {
  const m = await mountExpense(SupplierList, {});
  await m.live();
  await m.result('base.record_field.list', { rows: [row('contact', 'Contact', 'text'), row('local', 'Local', 'boolean')], total: 2, limit: 100, offset: 0 });
  await m.result('expense.supplier.list', { rows: [SUPPLIER], total: 1, limit: 50, offset: 0 });
  const table = m.wrapper.findComponent(DataTable as unknown as Component);
  return { ...m, table, prop: <T>(name: string) => (table.props() as Record<string, unknown>)[name] as T };
}

describe('SupplierList: the custom fields of the business', () => {
  it('writes them in the download and filters by a yes or no', async () => {
    const s = await setup();
    expect(s.prop<{ key: string; exportOnly?: boolean }[]>('columns').slice(-2).map((c) => [c.key, c.exportOnly])).toEqual([['field_values.contact', true], ['field_values.local', true]]);
    expect(s.prop<{ key: string }[]>('filterFields').map((f) => f.key)).toEqual(['field:local']);
    s.table.vm.$emit('update:filters', { 'field:local': 'true' });
    await flush();
    expect(s.params('expense.supplier.list').at(-1)).toMatchObject({ field_filters: ['local:true'], offset: 0 });
    await s.reopen();
    await s.result('expense.supplier.list', { rows: [], total: 0, limit: 50, offset: 0 });
    expect(s.wrapper.text()).toContain('No results');
  });

  it('the window opens with what the row says', async () => {
    const s = await setup();
    s.table.vm.$emit('rowClick', SUPPLIER);
    await flush();
    const shown = s.wrapper.findComponent(SupplierFormModal).props('customFields') ?? [];
    expect(shown.map((f) => [f.field_id, f.value])).toEqual([['contact', 'Ana'], ['local', '']]);
  });
});
