// The business's own fields in the product import (INVENTORY-F09): a column with a field's name goes to it by itself, the
// rows carry its values and a cell that reads two ways fails its row before it is sent.
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import type { CustomFieldValueOut } from '../../../../base/frontend/operations/custom_fields';
import { mountInventory, ok } from '../__tests__/mount-inventory';
import { ownFieldColumn } from '../lib/import-own-fields';
import { useProductImport } from './useProductImport';

const WEIGHT: CustomFieldValueOut = { field_id: 'w', name: 'Peso', field_type: 'number', options: [], is_required: false, sort_order: 0, value: '' };

async function setup(text: string) {
  let api!: ReturnType<typeof useProductImport>;
  const Probe = defineComponent({
    setup() {
      api = useProductImport(() => [WEIGHT]);
      return () => h('div');
    },
  });
  const m = await mountInventory(Probe, { locale: 'es' });
  m.net.onApi((call) => (call.url.startsWith('/api/tax/categories')
    ? ok({ rows: [{ key: 'product.generic' }], total: 1, limit: 1, offset: 0 })
    : ok({ dry_run: true, total: 0, ready: 0, created: 0, skipped: 0, failed: 0, rows: [] })));
  await api.start(new File([text], 'productos.csv', { type: 'text/csv' }));
  const sent = m.calls('/api/inventory/products/bulk_create').map((call) => JSON.parse(String(call.init.body)) as { rows: Record<string, unknown>[] });
  return { api, sent };
}

describe('useProductImport: the custom fields of the business', () => {
  it('guesses their columns and sends their values with each row', async () => {
    const { api, sent } = await setup('Nombre;SKU;Peso\nCafé;C-1;1,5\nTé;T-1;');
    expect(api.mapping.value).toEqual(['name', 'sku', ownFieldColumn('w')]);
    expect(sent[0].rows.map((row) => row.field_values)).toEqual([[{ field_id: 'w', value: '1.5' }], undefined]);
  });

  it('a figure that reads two ways fails its row, which is not sent', async () => {
    const { api, sent } = await setup('Nombre;SKU;Peso\nCafé;C-1;1.250\nTé;T-1;2');
    expect(sent[0].rows.map((row) => row.sku)).toEqual(['T-1']);
    expect(api.rehearsal.value.report?.failed.map((row) => [row.line, row.reason.startsWith('Peso: ')])).toEqual([[2, true]]);
  });
});
