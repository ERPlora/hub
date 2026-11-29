// What the tests of the demo item list share: an item's row and `setup()`, which mounts the page and follows its live list.
import { DataTable } from '@erplora/ui/components';
import type { Component } from 'vue';

import ItemListPage from '../pages/ItemListPage.vue';
import { flush, type MountOptions, mountDemo } from './mount-demo';

export const row = (id: string, name: string, { status, lineCount }: { status: 'open' | 'done'; lineCount: number }) => ({
  id,
  name,
  status,
  note: '',
  line_count: lineCount,
  updated_at: '2026-10-13T10:00:00Z',
});

export async function setup(options: MountOptions = {}) {
  const m = await mountDemo(ItemListPage, options);
  const call = await m.live();
  const testid = (id: string) => m.wrapper.find(`[data-testid="${id}"]`);
  // DataTable is generic over its rows: found as a plain component, its props read untyped.
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const rows = () => m.wrapper.findAll('[data-testid="demo-items-row"]');
  const params = () => m.client.stream.subscriptions('demo.item.list').map((s) => s.params);
  /** Opens the table's filters panel with its funnel. */
  async function openFilters() {
    await m.wrapper.get('[data-testid="demo-items-filters-toggle"]').trigger('click');
    await flush();
    return m.wrapper.get('[data-testid="demo-items-filters-panel"]');
  }
  /** Picks a status in the funnel's panel, as Ionic's popover does (`ionChange` with the value; «All»
   *  is the empty one), and applies it. */
  async function filterBy(value: 'open' | 'done' | 'all') {
    const panel = await openFilters();
    panel
      .get('[data-testid="demo-items-filter-status"]')
      .element.dispatchEvent(new CustomEvent('ionChange', { detail: { value: value === 'all' ? '' : value } }));
    await flush();
    await panel.get('[data-testid="demo-items-filters-apply"]').trigger('click');
    await flush();
  }
  /** The SDK reopens the stream 150 ms after the subscriptions change: results come on the new one. */
  async function showOnNewStream(page: unknown) {
    await m.clock.advance(150);
    await m.result(m.net.lastStream(), 'demo.item.list', page);
  }
  return { ...m, call, testid, table, prop, rows, params, openFilters, filterBy, showOnNewStream, show: (page: unknown, rev?: number) => m.result(call, 'demo.item.list', page, rev) };
}
