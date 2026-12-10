// Price Lists (WORKBOOK «Pantallas · Tarifas»): the old module's one screen, «Price lists» on top and
// «Discount rules» under it, each the title of its own table (and of what it downloads).
import { DataTable } from '@erplora/ui/components';
import { AppPage } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { flush, mountPricing } from '../__tests__/mount-pricing';
import PriceListsTable from '../components/PriceListsTable.vue';
import RulesTable from '../components/RulesTable.vue';
import ListsPage from './ListsPage.vue';

/** The titles of the screen's tables, top to bottom. */
const titles = (m: Awaited<ReturnType<typeof mountPricing>>): unknown[] =>
  m.wrapper.findAllComponents(DataTable as unknown as Component).map((table) => (table.props() as Record<string, unknown>).title);

describe('ListsPage', () => {
  it('stacks «Price lists» and «Discount rules» under the title «Price Lists»', async () => {
    const m = await mountPricing(ListsPage);
    expect(m.wrapper.findComponent(AppPage).props('title')).toBe('Price Lists');
    expect(titles(m)).toEqual(['Price lists', 'Discount rules']);
    expect(m.wrapper.findComponent(PriceListsTable).exists()).toBe(true);
    expect(m.wrapper.findComponent(RulesTable).exists()).toBe(true);
  });

  it('speaks Spanish', async () => {
    const m = await mountPricing(ListsPage, { locale: 'es' });
    expect(m.wrapper.findComponent(AppPage).props('title')).toBe('Tarifas');
    expect(titles(m)).toEqual(['Listas de precios', 'Reglas de descuento']);
  });

  it('each table remembers in the address that its starting «Active» was taken away, also on a reload', async () => {
    const m = await mountPricing(ListsPage);
    const statuses = (screen: typeof m) =>
      screen.wrapper.findAllComponents(DataTable as unknown as Component).map((table) => (table.props() as { filters: { status?: string } }).filters.status);
    expect(statuses(m)).toEqual(['active', 'active']);
    expect(m.router.currentRoute.value.query).toEqual({});
    m.wrapper.findAllComponents(DataTable as unknown as Component)[1].vm.$emit('filtersChange', {});
    await flush();
    expect(m.router.currentRoute.value.query).toEqual({ 'rules.status': '' });
    const reloaded = await mountPricing(ListsPage, { path: m.router.currentRoute.value.fullPath });
    expect(statuses(reloaded)).toEqual(['active', undefined]);
  });
});
