// The movements' list hands its table the query it reads with (BASE-F138, REPORTS-F09): «Download» reads every movement
// with the search, the filters and the order the list has set, never its page, and writes each type in the person's
// words.
import { downloadList, listQueryOf, offeredListTools, provideListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';

import { flush, mountInventory, page, tableOf } from '../__tests__/mount-inventory';
import MovementsPage from './MovementsPage.vue';

async function setup() {
  const exportList = vi.fn(async () => {});
  const m = await mountInventory(MovementsPage, { path: '/inventory/movements', provide: provideListTools({ exportList }) });
  const call = await m.live();
  await m.result(call, 'inventory.movement.list', page([]));
  return { ...m, exportList, ...tableOf(m) };
}

describe('MovementsPage: the query of the list', () => {
  it('is the movements with the search, the filters and the order the list has set, never its page', async () => {
    const s = await setup();
    s.table().vm.$emit('update:filters', { movement_type: 'reception', reference: ' ALB ' });
    s.table().vm.$emit('update:search', ' coffee ');
    await flush();
    expect(offeredListTools(s.wrapper)).toEqual(['download']);
    expect(listQueryOf(s.wrapper)).toEqual({
      operation: 'inventory.movement.list',
      params: { movement_type: 'reception', reference: 'ALB', search: 'coffee', sort: '-created_at' },
    });
  });

  it('downloads each type in the person’s words and the reference as the list shows it', async () => {
    const s = await setup();
    const request = await downloadList(s.wrapper, 'xlsx');
    expect(s.exportList).toHaveBeenCalledWith(request);
    const column = (key: string) => request.columns.find((c) => c.key === key);
    expect(column('movement_type')).toEqual({
      key: 'movement_type',
      label: 'Type',
      options: {
        initial: 'Initial',
        reception: 'Reception',
        sale: 'Sale',
        void: 'Void',
        count: 'Count',
        write_off: 'Write-off',
        refund: 'Refund',
      },
    });
    expect(column('reference_label')).toEqual({ key: 'reference_label', label: 'Reference' });
  });
});
