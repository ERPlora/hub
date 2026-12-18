import { DataTable } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';
import { defineComponent, h, ref, type VNode } from 'vue';

import { OWNER } from '../__tests__/mount-base';
import { BYE, errorFrame, flush, mountInShell, page } from '../__tests__/mount-in-shell';
import { liveListOf, useLiveList } from './live-list';
import type { ListWindow } from './server-table';

const OP = 'demo.item.list';
const row = (id: string) => ({ id, name: id });

type List = ReturnType<typeof useLiveList<'demo.item.list'>>;

const ids = (list: List): VNode => h('p', ((list.data.value?.rows ?? []) as { id: string }[]).map((r) => r.id).join(','));

async function mountFollowing<T>(follow: () => T, paint: (list: T) => VNode) {
  const exposed: { list?: T } = {};
  const Host = defineComponent({
    setup() {
      exposed.list = follow();
      return () => paint(exposed.list!);
    },
  });
  const m = await mountInShell(Host, {}, { path: '/', session: OWNER, messages: { en: {}, es: {} } });
  await m.live();
  return { ...m, list: exposed.list! };
}

async function setup(initial: ListWindow[], paint: (list: List) => VNode = ids) {
  const windows = ref(initial);
  const s = await mountFollowing(() => useLiveList(OP, () => ({ sort: 'name' as const }), () => windows.value), paint);
  return { ...s, windows };
}

async function withTwoWindows(paint?: (list: List) => VNode) {
  const s = await setup([{ limit: 100, offset: 0 }], paint);
  await s.result(OP, page([row('a')], 150, 100, 0));
  s.windows.value = [
    { limit: 100, offset: 0 },
    { limit: 50, offset: 100 },
  ];
  await flush();
  await s.reopen();
  return s;
}

describe('useLiveList', () => {
  it('follows one subscription for one window, with the query and the window', async () => {
    const s = await setup([{ limit: 50, offset: 0 }]);
    expect(s.params(OP)).toEqual([{ sort: 'name', limit: 50, offset: 0 }]);
    expect(s.list.status.value).toBe('loading');
    await s.result(OP, page([row('a'), row('b')], 2));
    expect(s.list.data.value).toEqual({ rows: [row('a'), row('b')], total: 2, limit: 50, offset: 0 });
    expect(s.list.status.value).toBe('live');
  });

  it('keeps where the page starts, which the table needs to step back from an emptied page', async () => {
    const s = await setup([{ limit: 50, offset: 50 }]);
    await s.result(OP, page([row('c')], 51, 50, 50));
    expect(s.list.data.value).toEqual({ rows: [row('c')], total: 51, limit: 50, offset: 50 });
  });

  it('keeps what the first page says besides its rows (how many runs failed)', async () => {
    const s = await setup([{ limit: 20, offset: 0 }]);
    await s.result(OP, { ...page([row('a')], 1, 20, 0), failed: 2 });
    expect(s.list.data.value).toEqual({ rows: [row('a')], total: 1, limit: 20, offset: 0, failed: 2 });
  });

  it('past 100 rows follows one subscription per window and joins their rows in order', async () => {
    const s = await withTwoWindows();
    expect(s.params(OP)).toEqual([
      { sort: 'name', limit: 100, offset: 0 },
      { sort: 'name', limit: 50, offset: 100 },
    ]);
    // The first window stays painted while the next one is on its way, and the list loads until that one answers.
    expect(s.list.data.value?.rows).toEqual([row('a')]);
    expect(s.list.status.value).toBe('loading');
    await s.result(OP, page([row('a')], 150, 100, 0), { offset: 0 });
    expect(s.list.status.value).toBe('loading');
    await s.result(OP, page([row('z')], 150, 50, 100), { offset: 100 });
    expect(s.list.data.value).toEqual({ rows: [row('a'), row('z')], total: 150, limit: 150, offset: 0 });
    expect(s.list.status.value).toBe('live');
    expect(s.wrapper.text()).toBe('a,z');
  });

  it('a table growing past its first window keeps its rows on screen while the next one loads', async () => {
    const s = await withTwoWindows((list) =>
      h(DataTable, {
        testid: 'grown',
        serverSide: true,
        columns: [{ key: 'name', label: 'Name' }],
        rows: (list.data.value?.rows ?? []) as { id: string }[],
        total: list.data.value?.total ?? 0,
        pageSize: 50,
        loading: list.status.value === 'loading',
      }),
    );
    expect(s.list.status.value).toBe('loading');
    expect(s.wrapper.findAll('[data-testid=grown-row]')).toHaveLength(1);
    expect(s.wrapper.find('[data-testid=grown-loading]').exists()).toBe(false);
  });

  it('an error in any window is the list’s error', async () => {
    const s = await withTwoWindows();
    await s.result(OP, page([row('a')], 150, 100, 0), { offset: 0 });
    s.net.lastStream().push(errorFrame(s.subId(OP, { offset: 100 }), 'internal'));
    await flush();
    expect(s.list.status.value).toBe('error');
    expect(s.list.error.value).toMatchObject({ code: 'internal' });
  });

  it('says it is reconnecting while the stream comes back, and keeps its rows', async () => {
    const s = await setup([{ limit: 50, offset: 0 }]);
    await s.result(OP, page([row('a')], 1));
    s.net.lastStream().push(BYE);
    await flush();
    expect(s.list.status.value).toBe('reconnecting');
    expect(s.list.data.value?.rows).toEqual([row('a')]);
  });

  it('going back to one window drops the extra subscriptions', async () => {
    const s = await setup([
      { limit: 100, offset: 0 },
      { limit: 100, offset: 100 },
    ]);
    expect(s.params(OP)).toHaveLength(2);
    s.windows.value = [{ limit: 50, offset: 0 }];
    await flush();
    await s.clock.advance(2500);
    expect(s.params(OP)).toEqual([{ sort: 'name', limit: 50, offset: 0 }]);
    await s.result(OP, page([row('a')], 1));
    expect(s.list.data.value).toEqual({ rows: [row('a')], total: 1, limit: 50, offset: 0 });
  });

  it('a window dropped when the rows shrink follows nothing once the page is left', async () => {
    const s = await withTwoWindows();
    s.windows.value = [{ limit: 50, offset: 0 }];
    await flush();
    s.wrapper.unmount();
    await flush();
    await s.clock.advance(2500);
    expect(s.params(OP)).toEqual([]);
  });

  it('joins the rows only up to the first window that has not arrived, never over a gap', async () => {
    const s = await setup([
      { limit: 100, offset: 0 },
      { limit: 100, offset: 100 },
      { limit: 50, offset: 200 },
    ]);
    await s.result(OP, page([row('a')], 250, 100, 0), { offset: 0 });
    await s.result(OP, page([row('z')], 250, 50, 200), { offset: 200 });
    expect(s.list.data.value?.rows).toEqual([row('a')]);
    await s.result(OP, page([row('m')], 250, 100, 100), { offset: 100 });
    expect(s.list.data.value?.rows).toEqual([row('a'), row('m'), row('z')]);
  });

  it('leaving the page drops every window, also one a phone opened later', async () => {
    const s = await withTwoWindows();
    expect(s.params(OP)).toHaveLength(2);
    s.wrapper.unmount();
    await flush();
    await s.clock.advance(2500);
    expect(s.params(OP)).toEqual([]);
  });
});

const FAILED = 'base.failed_event.list';
const useItems = liveListOf('items');

// The failed events and the approvals name their rows otherwise (`items`, `approvals`): their windows join the same way.
describe('liveListOf', () => {
  it('joins the windows of a list read that names its rows otherwise, keeping the rest of its first page', async () => {
    const m = await mountFollowing(
      () =>
        useItems(FAILED, () => ({}), () => [
          { limit: 100, offset: 0 },
          { limit: 50, offset: 100 },
        ]),
      () => h('p'),
    );
    expect(m.params(FAILED)).toEqual([
      { limit: 100, offset: 0 },
      { limit: 50, offset: 100 },
    ]);
    await m.result(FAILED, { items: [row('a')], total: 150 }, { offset: 0 });
    await m.result(FAILED, { items: [row('z')], total: 150 }, { offset: 100 });
    expect(m.list.data.value).toEqual({ items: [row('a'), row('z')], total: 150, limit: 150 });
  });
});
