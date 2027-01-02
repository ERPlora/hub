import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import type { BellCounterOut } from '../../../frontend/generated/operation-types/base';
import { clockReads, withFakeTimers } from '../__tests__/clock-reads';
import { errorFrame, flush, mountBase, subId } from '../__tests__/mount-base';
import { type BellReading, useBellCounters } from './bell-counters';

let reading: BellReading;
const Host = defineComponent({
  setup() {
    reading = useBellCounters();
    return () => h('div');
  },
});

function counter(key: string, count: number, route = '/demo/items'): BellCounterOut {
  const label = `Counter ${key}`;
  return {
    key,
    app: key.split('.')[0],
    count,
    route,
    label,
    icon: 'ion:warning-outline',
    severity: 'warning',
    title: `${label} (${count})`,
    body: null,
    action_label: 'Open',
    due: null,
  };
}

const counts = () => reading.counters.value?.counters.map((c) => c.count);

async function setup() {
  const m = await mountBase(Host);
  const call = await m.live();
  return { ...m, call };
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('useBellCounters', () => {
  it('follows base.bell.counters live: nothing until the first result, then each new one', async () => {
    const s = await setup();
    expect(s.client.stream.subscriptions('base.bell.counters').map((sub) => sub.params)).toEqual([{}]);
    expect(reading.counters.value).toBeUndefined();
    await s.result(s.call, 'base.bell.counters', { counters: [counter('demo.open_items', 3)], refresh_every: null });
    expect(counts()).toEqual([3]);
    await s.result(s.call, 'base.bell.counters', { counters: [counter('demo.open_items', 4)], refresh_every: null }, 2);
    expect(counts()).toEqual([4]);
  });

  it('a failed read keeps the last counters and says it failed; retrying reopens the stream', async () => {
    const s = await setup();
    await s.result(s.call, 'base.bell.counters', { counters: [counter('demo.open_items', 3)], refresh_every: null });
    s.call.push(errorFrame(subId(s.client, 'base.bell.counters'), 'internal'));
    await flush();
    expect(counts()).toEqual([3]);
    expect(reading.status.value).toBe('error');
    const reconnect = vi.spyOn(s.client.stream, 'reconnect');
    reading.refresh();
    expect(reconnect).toHaveBeenCalledOnce();
  });
});

describe('useBellCounters does not poll', () => {
  // The counters are told by the live query and asked again only when a counter says so (`refresh_every`, below).
  // Fake timers run the page's clock five minutes ahead: with no counter asking, nothing else must have asked the
  // server, nor reopened the stream.
  it('asks nothing more once subscribed, however long the page stays open', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval'] });
    try {
      const s = await setup();
      await s.result(s.call, 'base.bell.counters', { counters: [counter('demo.open_items', 1)], refresh_every: null });
      const streams = s.net.streams.length;
      vi.advanceTimersByTime(5 * 60_000);
      await flush();
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(s.net.api).toEqual([]);
      expect(s.net.changes).toEqual([]);
      expect(s.net.streams.length).toBe(streams);
      expect(s.client.stream.subscriptions('base.bell.counters')).toHaveLength(1);
    } finally {
      vi.useRealTimers();
      fetchSpy.mockRestore();
    }
  });
});

describe('useBellCounters runs again by the clock when a counter asks', () => {
  // A counter whose figure moves as time passes (a job waiting a minute with no device alive) has no event to re-run
  // the live query; `refresh_every` says how often `base.bell.counters` runs again on the server, through the open
  // stream: the live result is the only one the bell shows, so an event that brings the figure back is never hidden
  // behind a reading of its own. The fake timers are the test's only.
  const OP = 'base.bell.counters';

  async function clocked(answer: (run: number) => unknown) {
    const s = await setup();
    return { ...s, ...clockReads(s.net, OP, (run) => s.result(s.call, OP, answer(run), run + 1)) };
  }

  it(
    'every refresh_every seconds it runs the counters again on the open stream, alone, and shows its result',
    withFakeTimers(async () => {
      const s = await clocked(() => ({ counters: [counter('printing.stalled_kitchen', 2, '/printing/printers')], refresh_every: 30 }));
      await s.result(s.call, OP, { counters: [], refresh_every: 30 });
      expect(counts()).toEqual([]);
      const streams = s.net.streams.length;

      await s.tick(29_000);
      expect(s.reads()).toBe(0);
      await s.tick(1_000);
      expect(s.reads()).toBe(1);
      expect(s.net.changes.at(-1)?.add.map((sub) => sub.op)).toEqual([OP]);
      expect(counts()).toEqual([2]);
      await s.tick(30_000);
      expect(s.reads()).toBe(2);
      expect(s.net.streams.length).toBe(streams);
      expect(s.net.api.filter((call) => call.url.startsWith('/api/home/bell'))).toEqual([]);
    }),
  );

  it(
    'a figure the clock raised goes back down with the next live result, whatever the clock read',
    withFakeTimers(async () => {
      const s = await clocked(() => ({ counters: [counter('printing.stalled_receipt', 1, '/printing/printers')], refresh_every: 30 }));
      await s.result(s.call, OP, { counters: [], refresh_every: 30 });
      await s.tick(30_000);
      expect(counts()).toEqual([1]);

      await s.result(s.call, OP, { counters: [], refresh_every: null }, 9);
      expect(counts()).toEqual([]);
    }),
  );

  it(
    'stops running again when no counter asks any more, and when it is gone',
    withFakeTimers(async () => {
      const s = await clocked(() => ({ counters: [], refresh_every: 30 }));
      await s.result(s.call, OP, { counters: [], refresh_every: 30 });
      await s.tick(30_000);
      expect(s.reads()).toBe(1);

      await s.result(s.call, OP, { counters: [], refresh_every: null }, 5);
      await s.tick(5 * 60_000);
      expect(s.reads()).toBe(1);

      await s.result(s.call, OP, { counters: [], refresh_every: 30 }, 6);
      s.wrapper.unmount();
      await s.tick(5 * 60_000);
      expect(s.reads()).toBe(1);
    }),
  );

  it(
    'runs nothing again while the page is hidden',
    withFakeTimers(async () => {
      const s = await clocked(() => ({ counters: [], refresh_every: 30 }));
      await s.result(s.call, OP, { counters: [], refresh_every: 30 });
      const hidden = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
      try {
        await s.tick(60_000);
        expect(s.reads()).toBe(0);
      } finally {
        hidden.mockRestore();
      }
      await s.tick(30_000);
      expect(s.reads()).toBe(1);
    }),
  );
});
