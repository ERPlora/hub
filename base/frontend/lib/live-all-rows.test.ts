// `useLiveAllRows(op, query)`: every row of a live list a screen needs whole (a sheet to print), read in windows of a
// hundred, the server's cap on a list's `limit`: the first window, then as many as its total asks, joined in order,
// each one live. It is complete once every window has come.
import { RELEASE_GRACE_MS } from '@erplora/ui/sdk';
import { describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { OWNER } from '../__tests__/mount-base';
import { errorFrame, flush, mountInShell, page } from '../__tests__/mount-in-shell';
import { useLiveAllRows } from './live-all-rows';

const OP = 'demo.item.list';
const row = (id: string) => ({ id, name: id });

async function setup() {
  const status = ref<'open' | 'done'>('open');
  const exposed: { all?: ReturnType<typeof useLiveAllRows<'demo.item.list'>> } = {};
  const Host = defineComponent({
    setup() {
      exposed.all = useLiveAllRows(OP, () => ({ status: status.value }));
      return () => h('p', exposed.all!.rows.value.map((r) => r.id).join(','));
    },
  });
  const m = await mountInShell(Host, {}, { path: '/', session: OWNER, messages: { en: {}, es: {} } });
  await m.live();
  return { ...m, status, all: exposed.all! };
}

/** Mounted with a first window that says there are `total` rows, and the windows that total asks for opened. */
async function withTotal(total: number) {
  const s = await setup();
  await s.result(OP, page([row('1')], total, 100, 0));
  await flush();
  await s.reopen();
  return s;
}

describe('useLiveAllRows', () => {
  it('asks the first hundred rows and, when they are all, stays on one window and is complete', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ status: 'open', limit: 100, offset: 0 }]);
    expect([s.all.status.value, s.all.complete.value]).toEqual(['loading', false]);
    await s.result(OP, page([row('1'), row('2')], 2, 100, 0));
    expect(s.wrapper.text()).toBe('1,2');
    expect([s.all.status.value, s.all.total.value, s.all.complete.value]).toEqual(['live', 2, true]);
  });

  it('an empty list is complete with no rows', async () => {
    const s = await setup();
    await s.result(OP, page([], 0, 100, 0));
    expect([s.all.rows.value, s.all.complete.value]).toEqual([[], true]);
  });

  it('opens as many windows as the total asks, joins them in order and is complete only when all came', async () => {
    const s = await withTotal(250);
    expect(s.params(OP)).toEqual([
      { status: 'open', limit: 100, offset: 0 },
      { status: 'open', limit: 100, offset: 100 },
      { status: 'open', limit: 100, offset: 200 },
    ]);
    await s.result(OP, page([row('1')], 250, 100, 0), { offset: 0 });
    await s.result(OP, page([row('201')], 250, 100, 200), { offset: 200 });
    // The middle window has not come: what follows it waits, so the rows never jump.
    expect(s.wrapper.text()).toBe('1');
    expect(s.all.complete.value).toBe(false);
    await s.result(OP, page([row('101')], 250, 100, 100), { offset: 100 });
    expect(s.wrapper.text()).toBe('1,101,201');
    expect(s.all.complete.value).toBe(true);
  });

  it('drops the windows the total no longer asks for', async () => {
    const s = await withTotal(150);
    expect(s.params(OP)).toHaveLength(2);
    await s.result(OP, page([row('1')], 50, 100, 0), { offset: 0 });
    await flush();
    // A dropped subscription is released after the SDK's grace, then the stream reopens without it.
    await s.clock.advance(RELEASE_GRACE_MS);
    await s.reopen();
    expect(s.params(OP)).toEqual([{ status: 'open', limit: 100, offset: 0 }]);
    expect(s.wrapper.text()).toBe('1');
  });

  it('lets go of every window when the screen goes away', async () => {
    const s = await withTotal(250);
    expect(s.params(OP)).toHaveLength(3);
    s.wrapper.unmount();
    await flush();
    await s.clock.advance(RELEASE_GRACE_MS);
    await s.reopen();
    expect(s.params(OP)).toEqual([]);
  });

  it('follows a thousand rows at most', async () => {
    const s = await withTotal(5000);
    expect(s.params(OP).map((params) => params.offset)).toEqual([0, 100, 200, 300, 400, 500, 600, 700, 800, 900]);
    for (let offset = 0; offset < 1000; offset += 100) {
      await s.result(OP, page([row(String(offset))], 5000, 100, offset), { offset });
    }
    expect(s.all.complete.value).toBe(true);
  });

  it('loads until the last window answers, and keeps the rows it has meanwhile', async () => {
    const s = await withTotal(101);
    await s.result(OP, page([row('1')], 101, 100, 0), { offset: 0 });
    expect([s.all.status.value, s.wrapper.text()]).toEqual(['loading', '1']);
    await s.result(OP, page([row('101')], 101, 100, 100), { offset: 100 });
    expect([s.all.status.value, s.wrapper.text()]).toEqual(['live', '1,101']);
  });

  it('says the error of a window and keeps the rows it has', async () => {
    const s = await setup();
    await s.result(OP, page([row('1')], 1, 100, 0));
    s.net.lastStream().push(errorFrame(s.subId(OP), 'app_inactive'));
    await s.reopen();
    expect([s.all.status.value, s.all.error.value?.code, s.wrapper.text()]).toEqual(['error', 'app_inactive', '1']);
  });

  it('follows its query in every window', async () => {
    const s = await setup();
    s.status.value = 'done';
    await flush();
    await s.reopen();
    await s.clock.advance(RELEASE_GRACE_MS);
    expect(s.params(OP)).toEqual([{ status: 'done', limit: 100, offset: 0 }]);
  });
});
