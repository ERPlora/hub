import { afterEach, describe, expect, it, vi } from 'vitest';

import { row, setup } from '../__tests__/item-list';
import { flush } from '../__tests__/mount-demo';

const many = (n: number, from = 1) =>
  Array.from({ length: n }, (_, i) => row(`i${from + i}`, `Item ${from + i}`, { status: 'open', lineCount: 0 }));
const ids = (n: number, from = 1) => many(n, from).map((r) => r.id);

// On a phone the end of the list must ADD the next rows below the ones shown. The page keeps live windows from the
// first row (a bigger `limit`, `offset` 0, and one more window per 100 rows), so every row on screen stays live.
describe('ItemListPage on a phone: the end of the list grows the live window', () => {
  type MediaListener = (e: { matches: boolean }) => void;
  let listeners: MediaListener[] = [];
  /** happy-dom lays nothing out: the DataTable's phone breakpoint answers what this says. */
  function viewport(phone: boolean): void {
    listeners = [];
    vi.stubGlobal('matchMedia', (query: string) => ({
      media: query,
      matches: phone,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: (_type: string, listener: MediaListener) => listeners.push(listener),
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }));
  }
  async function cross(phone: boolean): Promise<void> {
    for (const listener of listeners) listener({ matches: phone });
    await flush();
  }
  const infinite = (s: Awaited<ReturnType<typeof setup>>) => s.wrapper.find('ion-infinite-scroll');
  /** The list scrolled to its end (Ionic asks for the next ones), and what was asked for sent. */
  const scrollToEnd = (s: Awaited<ReturnType<typeof setup>>) => infinite(s).element.dispatchEvent(new CustomEvent('ionInfinite')) && flush();
  const ended = (s: Awaited<ReturnType<typeof setup>>) => !infinite(s).exists() || (infinite(s).element as { disabled?: boolean }).disabled === true;

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('10 per page picked on a desk, then on a phone the end of the list asks for 20 from row 0 and shows both pages', async () => {
    viewport(false);
    const s = await setup();
    await s.show({ rows: many(12), total: 12, limit: 50, offset: 0 });
    s.wrapper.get('.data-table__page-size-select').element.dispatchEvent(new CustomEvent('ionChange', { detail: { value: 10 } }));
    await flush();
    expect(s.params()).toEqual([{ limit: 10, offset: 0, sort: 'updated_at', dir: 'desc' }]);
    await s.showOnNewStream({ rows: many(10), total: 12, limit: 10, offset: 0 });
    await cross(true);
    expect(s.params(), 'the first page alone is already a phone window').toEqual([{ limit: 10, offset: 0, sort: 'updated_at', dir: 'desc' }]);

    await scrollToEnd(s);
    expect(s.params()).toEqual([{ limit: 20, offset: 0, sort: 'updated_at', dir: 'desc' }]);
    expect(s.rows(), 'the shown rows stay while the bigger window loads').toHaveLength(10);
    await s.showOnNewStream({ rows: many(12), total: 12, limit: 20, offset: 0 });
    expect(s.rows().map((r) => r.attributes('data-id'))).toEqual(ids(12));
    expect(ended(s), 'every row is shown').toBe(true);

    // A write elsewhere re-runs the same window: a row of the second page is updated in place.
    const renamed = many(12).map((r) => (r.id === 'i11' ? { ...r, name: 'Renamed 11' } : r));
    await s.result(s.net.lastStream(), 'demo.item.list', { rows: renamed, total: 12, limit: 20, offset: 0 }, 2);
    expect(s.rows()).toHaveLength(12);
    expect(s.wrapper.text()).toContain('Renamed 11');
  });

  // One page of `demo.item.list` holds 100 rows at most (`ItemListIn.limit`, le=100). The end of the list never asks for
  // more in one query (at 50 per page the second one asked for 150 and the 422 left «The items could not be loaded»):
  // past 100 rows the next ones come in a live window of their own.
  it('the end of the list never asks for more than the server’s 100 rows', async () => {
    viewport(true);
    const s = await setup();
    await s.show({ rows: many(50), total: 250, limit: 50, offset: 0 });
    for (let n = 0; n < 3; n += 1) s.table().vm.$emit('loadMore');
    await flush();
    expect(s.params()).toEqual([
      { limit: 100, offset: 0, sort: 'updated_at', dir: 'desc' },
      { limit: 100, offset: 100, sort: 'updated_at', dir: 'desc' },
    ]);
  });

  it('past 100 rows a phone keeps growing at the end, one live window per 100 rows, and never pages', async () => {
    viewport(true);
    const s = await setup();
    await s.show({ rows: many(50), total: 160, limit: 50, offset: 0 });
    expect(s.testid('demo-items-page-next').exists(), 'no pager on a phone').toBe(false);
    await scrollToEnd(s);
    await s.showOnNewStream({ rows: many(100), total: 160, limit: 100, offset: 0 });
    expect(ended(s), 'more rows wait at the end').toBe(false);

    await scrollToEnd(s);
    const second = { limit: 50, offset: 100, sort: 'updated_at', dir: 'desc' };
    expect(s.params()).toEqual([{ limit: 100, offset: 0, sort: 'updated_at', dir: 'desc' }, second]);
    await s.showOnNewStream({ rows: many(100), total: 160, limit: 100, offset: 0 });
    expect(s.rows(), 'the shown rows stay while the next window loads').toHaveLength(100);
    await s.result(s.net.lastStream(), 'demo.item.list', { rows: many(60, 101), total: 160, limit: 50, offset: 100 }, 1, second);
    expect(s.rows().map((r) => r.attributes('data-id'))).toEqual(ids(160));
    expect(ended(s), 'every row is shown').toBe(true);
  });

  it('back on a desk, or with a new search, the window starts again at one page', async () => {
    viewport(true);
    const s = await setup();
    expect(s.params()).toEqual([{ limit: 50, offset: 0, sort: 'updated_at', dir: 'desc' }]);
    await s.show({ rows: many(50), total: 100, limit: 50, offset: 0 });
    await scrollToEnd(s);
    expect(s.params()).toEqual([{ limit: 100, offset: 0, sort: 'updated_at', dir: 'desc' }]);
    await s.showOnNewStream({ rows: many(100), total: 100, limit: 100, offset: 0 });

    await cross(false);
    expect(s.params(), 'a desk pages one page at a time').toEqual([{ limit: 50, offset: 0, sort: 'updated_at', dir: 'desc' }]);
    await s.showOnNewStream({ rows: many(50), total: 100, limit: 50, offset: 0 });

    await cross(true);
    await scrollToEnd(s);
    expect(s.params()).toEqual([{ limit: 100, offset: 0, sort: 'updated_at', dir: 'desc' }]);
    const bar = s.testid('demo-items-search').element as HTMLElement & { value?: string };
    bar.value = 'item';
    bar.dispatchEvent(new CustomEvent('ionInput', { detail: { value: 'item' } }));
    await flush();
    expect(s.params()).toEqual([{ search: 'item', limit: 50, offset: 0, sort: 'updated_at', dir: 'desc' }]);

    // A new status filter starts the window again too.
    await s.showOnNewStream({ rows: many(50), total: 100, limit: 50, offset: 0 });
    await scrollToEnd(s);
    expect(s.params()).toEqual([{ search: 'item', limit: 100, offset: 0, sort: 'updated_at', dir: 'desc' }]);
    await s.filterBy('open');
    expect(s.params()).toEqual([{ search: 'item', status: 'open', limit: 50, offset: 0, sort: 'updated_at', dir: 'desc' }]);
  });
});
