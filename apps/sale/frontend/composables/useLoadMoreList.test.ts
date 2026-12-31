// `useLoadMoreList(op, query, size)`: the till's lists (open checks, categories, products, services, quick notes),
// followed live from one window of `size` rows; «Load more» opens the next one, and a new query (another category,
// another search) starts again from one window.
import { describe, expect, it } from 'vitest';
import { shallowRef } from 'vue';

import { BYE, flush } from '../../../../base/frontend/__tests__/mount-in-shell';
import { errorFrame, mountComposable } from '../__tests__/mount-sale';
import { type LoadMoreList, useLoadMoreList } from './useLoadMoreList';

const OP = 'sale.order.list';

const row = (id: string) => ({ id });

async function setup(size = 2) {
  const query = shallowRef<Record<string, unknown>>({ status: 'open' });
  let list!: LoadMoreList<{ id: string }>;
  const m = await mountComposable(() => {
    list = useLoadMoreList<typeof OP, { id: string }>(OP, () => query.value, size);
  });
  await m.live();
  return { ...m, query, list: () => list };
}

describe('useLoadMoreList', () => {
  it('asks the first window with the query, the size as limit and offset 0', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ status: 'open', limit: 2, offset: 0 }]);
    expect(s.list().status.value).toBe('loading');
    await s.result(OP, { rows: [row('a'), row('b')], total: 3, limit: 2, offset: 0 });
    expect(s.list().rows.value).toEqual([row('a'), row('b')]);
    expect(s.list().total.value).toBe(3);
    expect(s.list().hasMore.value).toBe(true);
    expect(s.list().status.value).toBe('live');
  });

  it('«load more» opens the next window as one more subscription and appends its rows in order', async () => {
    const s = await setup();
    await s.result(OP, { rows: [row('a'), row('b')], total: 3, limit: 2, offset: 0 });
    s.list().loadMore();
    await s.reopen();
    expect(s.params(OP)).toEqual([
      { status: 'open', limit: 2, offset: 0 },
      { status: 'open', limit: 2, offset: 2 },
    ]);
    expect(s.list().status.value).toBe('loading');
    await s.result(OP, { rows: [row('a'), row('b')], total: 3, limit: 2, offset: 0 }, { offset: 0 });
    await s.result(OP, { rows: [row('c')], total: 3, limit: 2, offset: 2 }, { offset: 2 });
    expect(s.list().rows.value).toEqual([row('a'), row('b'), row('c')]);
    expect(s.list().hasMore.value).toBe(false);
  });

  it('never asks more than one window at a time while the last one is still loading', async () => {
    const s = await setup();
    await s.result(OP, { rows: [row('a'), row('b')], total: 9, limit: 2, offset: 0 });
    s.list().loadMore();
    s.list().loadMore();
    await s.reopen();
    expect(s.params(OP).map((p) => p.offset)).toEqual([0, 2]);
  });

  it('with every row on screen there is no more, and «load more» asks nothing', async () => {
    const s = await setup();
    await s.result(OP, { rows: [row('a'), row('b')], total: 2, limit: 2, offset: 0 });
    expect(s.list().hasMore.value).toBe(false);
    s.list().loadMore();
    await s.reopen();
    expect(s.params(OP).map((p) => p.offset)).toEqual([0]);
  });

  it('after a new query, «load more» waits for the first window of it', async () => {
    const s = await setup();
    await s.result(OP, { rows: [row('a'), row('b')], total: 9, limit: 2, offset: 0 });
    s.query.value = { status: 'open', search: 'ana' };
    await s.reopen();
    s.list().loadMore();
    await s.reopen();
    expect(s.params(OP)).toEqual([{ status: 'open', search: 'ana', limit: 2, offset: 0 }]);
  });

  it('a new query starts again from a single window and lets the others go', async () => {
    const s = await setup();
    await s.result(OP, { rows: [row('a'), row('b')], total: 3, limit: 2, offset: 0 });
    s.list().loadMore();
    await s.reopen();
    s.query.value = { status: 'open', search: 'ana' };
    // The window let go is released after the SDK's grace (a quick way back reuses it).
    await s.clock.advance(2000);
    await s.reopen();
    expect(s.params(OP)).toEqual([{ status: 'open', search: 'ana', limit: 2, offset: 0 }]);
  });

  it('refuses a window bigger than the server takes (100)', () => {
    expect(() => useLoadMoreList(OP, () => ({}), 101)).toThrow(/100/);
  });

  it('says the error of a window and keeps the rows it has', async () => {
    const s = await setup();
    await s.result(OP, { rows: [row('a'), row('b')], total: 3, limit: 2, offset: 0 });
    s.net.lastStream().push(errorFrame(s.subId(OP), 'app_inactive'));
    await s.reopen();
    expect(s.list().status.value).toBe('error');
    expect(s.list().error.value?.code).toBe('app_inactive');
    expect(s.list().rows.value).toEqual([row('a'), row('b')]);
  });

  it('without the connection, a new query not read yet is pending, never an answer of none (hub#5461)', async () => {
    const s = await setup();
    await s.result(OP, { rows: [row('a'), row('b')], total: 3, limit: 2, offset: 0 });
    expect(s.list().pending.value).toBe(false);
    s.net.lastStream().push(BYE);
    await flush();
    s.query.value = { status: 'closed' };
    await flush();
    expect(s.list().status.value).toBe('reconnecting');
    expect(s.list().pending.value).toBe(true);
    expect(s.list().rows.value).toEqual([]);
  });
});
