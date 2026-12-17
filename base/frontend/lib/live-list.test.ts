import { describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { OWNER } from '../__tests__/mount-base';
import { errorFrame, flush, mountInShell, page } from '../__tests__/mount-in-shell';
import { useLiveList } from './live-list';
import type { ListWindow } from './server-table';

const OP = 'demo.item.list';
const row = (id: string) => ({ id, name: id });

async function setup(initial: ListWindow[]) {
  const windows = ref(initial);
  const exposed: { list?: ReturnType<typeof useLiveList<'demo.item.list'>> } = {};
  const Host = defineComponent({
    setup() {
      exposed.list = useLiveList(OP, () => ({ sort: 'name' as const }), () => windows.value);
      const rows = () => (exposed.list!.data.value?.rows ?? []) as { id: string }[];
      return () => h('p', rows().map((r) => r.id).join(','));
    },
  });
  const m = await mountInShell(Host, {}, { path: '/', session: OWNER, messages: { en: {}, es: {} } });
  await m.live();
  return { ...m, windows, list: exposed.list! };
}

async function withTwoWindows() {
  const s = await setup([{ limit: 100, offset: 0 }]);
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

  it('past 100 rows follows one subscription per window and joins their rows in order', async () => {
    const s = await withTwoWindows();
    expect(s.params(OP)).toEqual([
      { sort: 'name', limit: 100, offset: 0 },
      { sort: 'name', limit: 50, offset: 100 },
    ]);
    // The first window stays painted, and the list stays live, while the next one is on its way.
    expect(s.list.data.value?.rows).toEqual([row('a')]);
    expect(s.list.status.value).toBe('live');
    await s.result(OP, page([row('a')], 150, 100, 0), { offset: 0 });
    await s.result(OP, page([row('z')], 150, 50, 100), { offset: 100 });
    expect(s.list.data.value).toEqual({ rows: [row('a'), row('z')], total: 150, limit: 150, offset: 0 });
    expect(s.wrapper.text()).toBe('a,z');
  });

  it('an error in any window is the list’s error', async () => {
    const s = await withTwoWindows();
    await s.result(OP, page([row('a')], 150, 100, 0), { offset: 0 });
    s.net.lastStream().push(errorFrame(s.subId(OP, { offset: 100 }), 'internal'));
    await flush();
    expect(s.list.status.value).toBe('error');
    expect(s.list.error.value).toMatchObject({ code: 'internal' });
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
  });
});
