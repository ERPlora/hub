// What every tab page of Price Lists does the same way (WORKBOOK «Pantallas»): its one table, without a title of its
// own, filling the page under the title «Price Lists» and the app's tabs with its own lit, in English and Spanish; the
// table keeps in the address that its starting «Active» was taken away.
import { DataTable } from '@erplora/ui/components';
import { AppPage } from '@erplora/ui/shell';
import { expect, it } from 'vitest';
import type { Component } from 'vue';

import { listFillProblems } from '../../../../frontend/testing/list-fill';
import { flush, mountPricing, type MountOptions } from './mount-pricing';

export interface TabPage {
  page: Component;
  path: string;
  /** The tab the page lights. */
  tab: 'lists' | 'discounts';
  /** The page's table, and the other tab's, which it never shows. */
  table: Component;
  other: Component;
  /** The key of the table's status filter in the address. */
  statusKey: string;
}

type Mounted = Awaited<ReturnType<typeof mountPricing>>;

const tables = (m: Mounted) => m.wrapper.findAllComponents(DataTable as unknown as Component);
const status = (m: Mounted) => (tables(m)[0].props() as { filters: { status?: string } }).filters.status;

export function itIsATabWithOneTable(spec: TabPage): void {
  const mount = (options: MountOptions = {}) => mountPricing(spec.page, { path: spec.path, ...options });

  it('is its table alone, under the title «Price Lists» and the app’s two tabs, its own lit', async () => {
    const m = await mount();
    const page = m.wrapper.findComponent(AppPage);
    expect(page.props('title')).toBe('Price Lists');
    expect((page.props('tabs') as Array<{ id: string; to: string }>).map((tab) => [tab.id, tab.to])).toEqual([
      ['lists', '/pricing/lists'],
      ['discounts', '/pricing/discounts'],
    ]);
    expect(page.props('tabsLabel')).toBe('Price Lists sections');
    const tabbar = m.wrapper.find('ion-segment.tabbar').element as HTMLElement & { value?: string };
    expect(tabbar.value ?? tabbar.getAttribute('value')).toBe(spec.tab);
    expect(m.wrapper.findComponent(spec.table).exists()).toBe(true);
    expect(m.wrapper.findComponent(spec.other).exists()).toBe(false);
    expect(tables(m)).toHaveLength(1);
  });

  it('the table has no title of its own: the screen and its tab already name it', async () => {
    const m = await mount();
    expect((tables(m)[0].props() as Record<string, unknown>).title).toBe('');
  });

  it('the list fills the page between the bar and the tabs', async () => {
    const m = await mount();
    expect(listFillProblems(m.wrapper)).toEqual([]);
  });

  it('speaks Spanish', async () => {
    const m = await mount({ locale: 'es' });
    const page = m.wrapper.findComponent(AppPage);
    expect(page.props('title')).toBe('Tarifas');
    expect(page.props('tabsLabel')).toBe('Secciones de Tarifas');
  });

  it('the table remembers in the address that its starting «Active» was taken away, also on a reload', async () => {
    const m = await mount();
    expect(status(m)).toBe('active');
    expect(m.router.currentRoute.value.query).toEqual({});
    tables(m)[0].vm.$emit('filtersChange', {});
    await flush();
    expect(m.router.currentRoute.value.query).toEqual({ [spec.statusKey]: '' });
    const reloaded = await mountPricing(spec.page, { path: m.router.currentRoute.value.fullPath });
    expect(status(reloaded)).toBeUndefined();
  });
}
