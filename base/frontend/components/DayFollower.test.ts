// The business's day followed on every screen beside the pane: a till, a Sales screen or a time clock stays open for
// days, and what a screen says about «today» is the server's answer of the day it was asked. At midnight on the
// business's clock the tab's live answers are asked again (the stream reopens and the server runs each one anew), so
// the day's sales, what is due or overdue, who is away and the hours of today move to the new day without a reload.
// It paints nothing.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { business, flush, mountBase } from '../__tests__/mount-base';
import DayFollower from './DayFollower.vue';

async function open(timezone: string) {
  const m = await mountBase(DayFollower);
  const call = await m.live();
  await m.result(call, 'base.business.get', business({ timezone }));
  return { ...m, call, streams: () => m.net.streams.length };
}

async function tick(minutes = 1): Promise<void> {
  vi.advanceTimersByTime(minutes * 60_000);
  await flush();
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
});
afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = '';
});

describe('DayFollower', () => {
  it('paints nothing', async () => {
    vi.setSystemTime(new Date('2026-12-24T12:00:00Z'));
    const m = await open('Europe/Madrid');
    expect(m.wrapper.text()).toBe('');
  });

  it('at midnight on the business’s clock the live answers are asked again, once', async () => {
    vi.setSystemTime(new Date('2026-12-24T22:59:30Z')); // 23:59:30 in Madrid
    const m = await open('Europe/Madrid');
    const before = m.streams();
    await tick();
    expect(m.streams()).toBe(before + 1);
    await tick(5);
    expect(m.streams()).toBe(before + 1);
  });

  it('it is the business’s midnight, not another zone’s', async () => {
    vi.setSystemTime(new Date('2026-12-24T22:59:30Z')); // 23:59:30 in Madrid, 22:59:30 in the Canaries
    const m = await open('Atlantic/Canary');
    const before = m.streams();
    await tick();
    expect(m.streams()).toBe(before);
    await tick(60); // 23:59:30 → 0:00:30 in the Canaries
    expect(m.streams()).toBe(before + 1);
  });

  it('the business answering its zone asks nothing again, though its day is not the device’s', async () => {
    vi.setSystemTime(new Date('2026-12-24T23:30:00Z')); // already the 25th in Tokyo, still the 24th in Honolulu
    const m = await mountBase(DayFollower);
    const call = await m.live();
    const before = m.net.streams.length;
    await m.result(call, 'base.business.get', business({ timezone: 'Asia/Tokyo' }));
    await m.result(call, 'base.business.get', business({ timezone: 'Pacific/Honolulu' }), 2);
    expect(m.net.streams.length).toBe(before);
  });
});
