// hub#687: the business's clock on a screen, as `base.business.get` says it (the hub's zone): followed live, one
// subscription for the whole tab however many pieces ask, and unknown until the business answers: never a zone written
// by hand.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, effectScope, h } from 'vue';

import { business, BYE, errorFrame, flush, HELLO, mountBase } from '../__tests__/mount-base';
import { businessZoneNow, todayIn, useBusinessClock, useBusinessToday, useBusinessZone, useWallNow, wallClockIn } from './zone';

const Probe = defineComponent({
  setup() {
    const zone = useBusinessZone();
    return () => h('span', { 'data-testid': 'zone' }, zone.value ?? 'unknown');
  },
});

afterEach(() => {
  document.body.innerHTML = '';
});

describe('todayIn', () => {
  const NIGHT = new Date('2026-11-24T23:30:00Z');

  it('is the day it is in the zone', () => {
    expect([todayIn('Atlantic/Canary', NIGHT), todayIn('Europe/Madrid', NIGHT)]).toEqual(['2026-11-24', '2026-11-25']);
  });

  it('is the device’s day while the zone is not known, or is none the browser knows', () => {
    const device = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(NIGHT);
    expect([todayIn(undefined, NIGHT), todayIn('Mars/Olympus', NIGHT)]).toEqual([device, device]);
  });
});

describe('wallClockIn', () => {
  const NIGHT = new Date('2026-11-24T23:30:00Z');

  it('is the day and the 24-hour time the clock of the zone shows, as a datetime-local field takes them', () => {
    expect([wallClockIn('Atlantic/Canary', NIGHT), wallClockIn('Europe/Madrid', NIGHT)]).toEqual(['2026-11-24T23:30', '2026-11-25T00:30']);
    expect(wallClockIn('America/New_York', Date.parse('2026-11-24T17:05:00Z'))).toBe('2026-11-24T12:05');
  });

  it('is the device’s clock while the zone is not known, or is none the browser knows', () => {
    const device = new Date(NIGHT.getTime() - NIGHT.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
    expect([wallClockIn(undefined, NIGHT), wallClockIn('Mars/Olympus', NIGHT)]).toEqual([device, device]);
  });
});

describe('useWallNow', () => {
  it('is the time, today and now on the clock of the zone, a minute later each minute, and stops when what asked for it goes', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    try {
      // 22:59 UTC is a minute to midnight in Madrid in December (UTC+1).
      vi.setSystemTime(new Date('2026-12-06T22:59:30Z'));
      const scope = effectScope();
      const { clock, today, now } = scope.run(() => useWallNow(() => 'Europe/Madrid'))!;
      expect([clock.value.toISOString(), today.value, now.value]).toEqual(['2026-12-06T22:59:30.000Z', '2026-12-06', '2026-12-06T23:59']);
      vi.advanceTimersByTime(60_000);
      expect([clock.value.toISOString(), today.value, now.value]).toEqual(['2026-12-06T23:00:30.000Z', '2026-12-07', '2026-12-07T00:00']);
      scope.stop();
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('businessZoneNow', () => {
  it('is the zone the tab already follows, unknown until the business answers, and asks the server nothing', async () => {
    const m = await mountBase(Probe);
    const call = await m.live();
    expect(businessZoneNow(m.client)).toBeUndefined();
    await m.result(call, 'base.business.get', business({ timezone: 'Atlantic/Canary' }));
    expect(businessZoneNow(m.client)).toBe('Atlantic/Canary');
    expect(m.client.stream.subscriptions('base.business.get')).toHaveLength(1);
  });
});

describe('useBusinessZone', () => {
  it("is the business's zone, unknown until it answers, and follows each change live", async () => {
    const m = await mountBase(Probe);
    const call = await m.live();
    const shown = () => m.wrapper.find('[data-testid="zone"]').text();
    expect(shown()).toBe('unknown');
    await m.result(call, 'base.business.get', business({ timezone: 'Atlantic/Canary' }));
    expect(shown()).toBe('Atlantic/Canary');
    await m.result(call, 'base.business.get', business({ timezone: 'Asia/Tokyo' }), 2);
    await flush();
    expect(shown()).toBe('Asia/Tokyo');
  });
});

describe('useBusinessClock', () => {
  const Unread = defineComponent({
    setup() {
      const { zone, unread } = useBusinessClock();
      return () => h('span', { 'data-testid': 'clock' }, `${zone.value ?? 'unknown'} ${unread.value}`);
    },
  });

  it('says its zone could not be read only when it failed, and takes it back when the business answers', async () => {
    const m = await mountBase(Unread);
    const call = await m.live();
    const shown = () => m.wrapper.find('[data-testid="clock"]').text();
    expect(shown()).toBe('unknown false');
    call.push(errorFrame(m.client.stream.subscriptions('base.business.get')[0].id, 'base.boom'));
    await flush();
    expect(shown()).toBe('unknown true');
    await m.result(call, 'base.business.get', business({ timezone: 'Atlantic/Canary' }));
    expect(shown()).toBe('Atlantic/Canary false');
    // The zone it knows stays good when a later read fails.
    call.push(errorFrame(m.client.stream.subscriptions('base.business.get')[0].id, 'base.boom'));
    await flush();
    expect(shown()).toBe('Atlantic/Canary false');
  });

  it('says so too while the stream is down and it never answered', async () => {
    const m = await mountBase(Unread);
    const call = await m.live();
    call.push(HELLO);
    call.push(BYE);
    await flush();
    expect(m.wrapper.find('[data-testid="clock"]').text()).toBe('unknown true');
  });
});

describe('useBusinessToday', () => {
  const Today = defineComponent({
    setup() {
      const today = useBusinessToday();
      return () => h('span', { 'data-testid': 'today' }, today.value);
    },
  });

  it('is today on the business’s clock once it answers, and turns at its midnight while the screen stays open', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    try {
      vi.setSystemTime(new Date('2026-12-06T22:59:30Z')); // 23:59:30 in Madrid, 11:59:30 in Tokyo the next day
      const m = await mountBase(Today);
      const call = await m.live();
      const shown = () => m.wrapper.find('[data-testid="today"]').text();
      await m.result(call, 'base.business.get', business({ timezone: 'Asia/Tokyo' }));
      expect(shown()).toBe('2026-12-07');
      await m.result(call, 'base.business.get', business({ timezone: 'Europe/Madrid' }), 2);
      expect(shown()).toBe('2026-12-06');
      vi.advanceTimersByTime(60_000);
      await flush();
      expect(shown()).toBe('2026-12-07');
    } finally {
      vi.useRealTimers();
    }
  });
});
