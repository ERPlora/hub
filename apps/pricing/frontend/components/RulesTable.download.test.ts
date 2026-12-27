// The discount rules' table hands its query to «Download» (BASE-F138, REPORTS-F09): every rule with the search, the
// filters and the order it has set, never its page; the file is named after the table and says the type, what each
// rule applies to in the person's words, and whether it is active.
import { DataTable } from '@erplora/ui/components';
import { downloadList, listQueryOf, offeredListTools, provideListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { business } from '../__tests__/fixtures';
import { flush, mountPricing, page } from '../__tests__/mount-pricing';
import RulesTable from './RulesTable.vue';

async function setup() {
  const exportList = vi.fn(async () => {});
  const m = await mountPricing(RulesTable, { provide: provideListTools({ exportList }) });
  await m.live();
  await m.result('base.business.get', business());
  await m.result('pricing.rule.list', page([]));
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  return { ...m, exportList, table };
}

describe('RulesTable: the query of the list', () => {
  it('is the rules with the search, the filters and the order the table has set, never its page', async () => {
    const s = await setup();
    s.table().vm.$emit('filtersChange', { rule_type: 'percent', status: 'inactive' });
    s.table().vm.$emit('update:search', ' summer ');
    await flush();
    expect(offeredListTools(s.wrapper)).toEqual(['download']);
    expect(listQueryOf(s.wrapper)).toEqual({
      operation: 'pricing.rule.list',
      params: { rule_type: 'percent', status: 'inactive', search: 'summer', sort: 'name', dir: 'asc' },
    });
  });

  it('downloads as «Discount rules», with the type and the scope in the person’s words and whether it is active', async () => {
    const s = await setup();
    const request = await downloadList(s.wrapper, 'xlsx');
    expect(s.exportList).toHaveBeenCalledWith(request);
    expect(request.title).toBe('Discount rules');
    const column = (label: string) => request.columns.find((c) => c.label === label);
    expect(column('Type')).toMatchObject({ key: 'rule_type', options: { percent: 'Percentage', tiered: 'Tiered' } });
    // What it applies to, as the list says it: the product's name, not «A product» (hub#4939).
    expect(column('Applies to')).toMatchObject({ key: 'applies_to_label' });
    // Its yes or no: the status the screen paints is no field of the rule.
    expect(column('Status')).toMatchObject({ key: 'is_active', options: { true: 'Active', false: 'Inactive' } });
  });
});
