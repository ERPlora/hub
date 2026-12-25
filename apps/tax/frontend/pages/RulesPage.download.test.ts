// The tax rules' list hands its table the query it reads with (BASE-F138, REPORTS-F09): «Download» reads every rule
// with its status, the search, the filters and the order the list has set, never its page; the file names each
// category, as the list does, and says the type and the qualification in the person's words.
import { DataTable, type DataTableColumn, type DataTableLookupFilter } from '@erplora/ui/components';
import { downloadList, listQueryOf, offeredListTools, provideListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { flush, mountTax, page, saidWithStatus } from '../__tests__/mount-tax';
import RulesPage from './RulesPage.vue';

async function setup() {
  const exportList = vi.fn(async () => {});
  const m = await mountTax(RulesPage, { path: '/tax/rules', provide: provideListTools({ exportList }) });
  await m.live();
  await m.result('tax.rule.list', page([]));
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const category = () =>
    ((table().props() as Record<string, unknown>).columns as DataTableColumn[]).find((column) => column.key === 'tax_category_key')?.filter as DataTableLookupFilter;
  return { ...m, exportList, table, category };
}

/** Filtered by the food category, the list names it. */
async function namesTheFood(s: Awaited<ReturnType<typeof setup>>): Promise<void> {
  s.table().vm.$emit('update:filters', { tax_category_key: 'restaurant.food' });
  await flush();
  expect(s.category().selected).toEqual({ value: 'restaurant.food', label: 'Comida (restaurant.food)' });
}

describe('RulesPage: the query of the list', () => {
  it('is the rules with their status, the search, the filters and the order the list has set, never its page', async () => {
    const s = await setup();
    s.find('tax-rules-status').element.dispatchEvent(new CustomEvent('ionChange', { detail: { value: 'inactive' } }));
    // One pick after another, as a person makes them: the status is in the address before the filters go there.
    await flush();
    s.table().vm.$emit('update:filters', { tax_type: 'vat', rate_min: '10' });
    s.table().vm.$emit('update:search', ' food ');
    await flush();
    expect(offeredListTools(s.wrapper)).toEqual(['download']);
    expect(listQueryOf(s.wrapper)).toEqual({
      operation: 'tax.rule.list',
      params: { tax_type: 'vat', rate_min: '10', status: 'inactive', search: 'food', sort: 'tax_category_key', dir: 'asc' },
    });
  });

  it('says the status picked beside the table by its name', async () => {
    expect(await saidWithStatus(await setup(), 'tax-rules-status', 'inactive')).toEqual(['Status: Deactivated']);
  });

  it('downloads the name of each category and the type and qualification in the person’s words', async () => {
    const s = await setup();
    const request = await downloadList(s.wrapper, 'xlsx');
    expect(s.exportList).toHaveBeenCalledWith(request);
    const column = (label: string) => request.columns.find((c) => c.label === label);
    expect(column('Category')).toEqual({ key: 'tax_category_name', label: 'Category' });
    expect(column('Type')?.options).toMatchObject({ vat: 'VAT' });
    expect(column('Qualification')?.options).toMatchObject({ exempt: 'Exempt' });
  });

  it('names the category it is filtered by with the name the filter offered it by', async () => {
    const s = await setup();
    s.net.onApi(() => Response.json({ rows: [{ key: 'restaurant.food', name: 'Food', display_name: 'Comida' }], total: 1, limit: 50, offset: 0 }));
    await s.category().load('com');
    await namesTheFood(s);
  });

  it('names the category a link or a reload brings, which nobody searched for', async () => {
    const s = await setup();
    s.net.onApi(({ url }) => Response.json(url.includes('/api/tax/categories/detail') ? { key: 'restaurant.food', name: 'Food', display_name: 'Comida' } : {}));
    await namesTheFood(s);
  });
});
