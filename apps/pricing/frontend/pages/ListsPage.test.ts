// Price Lists (WORKBOOK «Pantallas · Tarifas»): two views of one screen, «Price lists» and «Discounts», one table each
// filling the page; the view is in the address (`?view=rules`) and the app's menu keeps its one entry.
import { DataTable, ViewTabs } from '@erplora/ui/components';
import { AppPage } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { listFillProblems } from '../../../../frontend/testing/list-fill';
import { flush, ionValue, mountPricing, type MountOptions } from '../__tests__/mount-pricing';
import PriceListsTable from '../components/PriceListsTable.vue';
import RulesTable from '../components/RulesTable.vue';
import ListsPage from './ListsPage.vue';

type Mounted = Awaited<ReturnType<typeof mountPricing>>;

async function setup(path = '/pricing/lists', options: MountOptions = {}): Promise<Mounted> {
  const m = await mountPricing(ListsPage, { path, ...options });
  await m.live();
  return m;
}

const tables = (m: Mounted) => m.wrapper.findAllComponents(DataTable as unknown as Component);
const shown = (m: Mounted) => (m.wrapper.findComponent(ViewTabs as unknown as Component).props() as { modelValue: string }).modelValue;
const status = (m: Mounted) => (tables(m)[0].props() as { filters: { status?: string } }).filters.status;
// Stencil's slot patch hides the `textContent` of an ion-label under happy-dom: its markup is the label.
const label = (m: Mounted, testid: string) => m.inDoc(testid)?.querySelector('ion-label')?.innerHTML;

describe('ListsPage', () => {
  it('opens on the price lists alone, under «Price Lists» and without tabs of the app’s menu', async () => {
    const m = await setup();
    const page = m.wrapper.findComponent(AppPage);
    expect(page.props('title')).toBe('Price Lists');
    expect(page.props('tabs')).toEqual([]);
    expect(shown(m)).toBe('lists');
    expect(tables(m)).toHaveLength(1);
    expect(m.wrapper.findComponent(PriceListsTable).exists()).toBe(true);
    expect(m.wrapper.findComponent(RulesTable).exists()).toBe(false);
    expect(m.params('pricing.rule.list')).toHaveLength(0);
  });

  it('names its two views «Price lists» and «Discounts», in English and in Spanish', async () => {
    const m = await setup();
    expect(m.inDoc('pricing-view')?.getAttribute('aria-label')).toBe('Price lists and discounts');
    expect([label(m, 'pricing-view-lists'), label(m, 'pricing-view-rules')]).toEqual(['Price lists', 'Discounts']);
    const es = await setup('/pricing/lists', { locale: 'es' });
    expect(es.wrapper.findComponent(AppPage).props('title')).toBe('Tarifas');
    expect(es.inDoc('pricing-view')?.getAttribute('aria-label')).toBe('Tarifas y descuentos');
    expect([label(es, 'pricing-view-lists'), label(es, 'pricing-view-rules')]).toEqual(['Tarifas', 'Descuentos']);
  });

  it('?view=rules opens on the discount rules alone', async () => {
    const m = await setup('/pricing/lists?view=rules');
    expect(shown(m)).toBe('rules');
    expect(tables(m)).toHaveLength(1);
    expect(m.wrapper.findComponent(RulesTable).exists()).toBe(true);
    expect(m.wrapper.findComponent(PriceListsTable).exists()).toBe(false);
    expect(m.params('pricing.price_list.list')).toHaveLength(0);
  });

  it('switching to the discounts puts the view in the address and leaves the lists’ search behind', async () => {
    const m = await setup('/pricing/lists?q=vip&status=');
    await ionValue(m.inDoc('pricing-view'), 'rules');
    expect(m.router.currentRoute.value.query).toEqual({ view: 'rules' });
    expect(m.wrapper.findComponent(RulesTable).exists()).toBe(true);
  });

  it('switching back to the price lists leaves the discounts’ search behind and the address clean', async () => {
    const m = await setup('/pricing/lists?view=rules&rules.q=happy');
    await ionValue(m.inDoc('pricing-view'), 'lists');
    expect(m.router.currentRoute.value.query).toEqual({});
    expect(m.wrapper.findComponent(PriceListsTable).exists()).toBe(true);
  });

  it('each view’s table fills the page', async () => {
    expect(listFillProblems((await setup()).wrapper)).toEqual([]);
    expect(listFillProblems((await setup('/pricing/lists?view=rules')).wrapper)).toEqual([]);
  });

  it('the rules remember under «rules.» that their starting «Active» was taken away, also on a reload', async () => {
    const m = await setup('/pricing/lists?view=rules');
    expect(status(m)).toBe('active');
    tables(m)[0].vm.$emit('filtersChange', {});
    await flush();
    expect(m.router.currentRoute.value.query).toEqual({ view: 'rules', 'rules.status': '' });
    const reloaded = await setup(m.router.currentRoute.value.fullPath);
    expect(status(reloaded)).toBeUndefined();
  });

  it('the price lists remember it with no prefix, also on a reload', async () => {
    const m = await setup();
    expect(status(m)).toBe('active');
    tables(m)[0].vm.$emit('filtersChange', {});
    await flush();
    expect(m.router.currentRoute.value.query).toEqual({ status: '' });
    const reloaded = await setup(m.router.currentRoute.value.fullPath);
    expect(status(reloaded)).toBeUndefined();
  });
});
