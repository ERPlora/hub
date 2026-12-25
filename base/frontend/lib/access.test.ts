import { ApiError, type SubListener } from '@erplora/ui/sdk';
import { leaveWithoutAsking } from '@erplora/ui/shell';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { memoryStorage } from '../__tests__/mount-base';
import { spaDocument } from '../__tests__/spa-document';
import {
  announceSwitch,
  BADGE_MAX_GAP_MS,
  createBadgeReader,
  createIdleLock,
  enterWith,
  onSessionChanged,
  readAccess,
  nextWithHash,
  safeNext,
  sessionChanged,
  startWayIn,
  takeSwitchAnnouncement,
} from './access';

vi.mock('@erplora/ui/shell', async (original) => ({ ...(await original<object>()), leaveWithoutAsking: vi.fn() }));

function reply(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });
}

describe('enterWith', () => {
  it('posts the entry as JSON with the CSRF token and answers where to go', async () => {
    const fetcher = vi.fn().mockResolvedValue(reply(200, { next: '/sale/pos' }));
    const next = await enterWith('/auth/pin', { person: 'p1', pin: '4826', next: '/sale/pos' }, spaDocument(), fetcher);
    expect(next).toBe('/sale/pos');
    const [url, init] = fetcher.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/auth/pin');
    expect(init.method).toBe('POST');
    expect(init.credentials).toBe('same-origin');
    expect((init.headers as Record<string, string>)['X-CSRFToken']).toBe('tok123');
    expect(JSON.parse(String(init.body))).toEqual({ person: 'p1', pin: '4826', next: '/sale/pos' });
  });

  it('a refusal is the envelope’s code and sentence', async () => {
    const fetcher = vi.fn().mockResolvedValue(reply(401, { error: { code: 'base.pin_incorrect', message: 'Wrong PIN.' } }));
    const refused = await enterWith('/auth/pin', { person: 'p1', pin: '0000' }, spaDocument(), fetcher).catch((e) => e);
    expect(refused).toBeInstanceOf(ApiError);
    expect([refused.status, refused.code, refused.message]).toEqual([401, 'base.pin_incorrect', 'Wrong PIN.']);
  });

  it('too many attempts carries how long to wait, from Retry-After', async () => {
    const body = { error: { code: 'base.too_many_attempts', message: 'Too many wrong attempts. Wait 3 minutes.' } };
    const fetcher = vi.fn().mockResolvedValue(reply(429, body, { 'Retry-After': '170' }));
    const refused = await enterWith('/auth/badge', { badge: '0012345678' }, spaDocument(), fetcher).catch((e) => e);
    expect([refused.code, refused.details.retry_after]).toEqual(['base.too_many_attempts', 170]);
  });

  it('an answer that is not the envelope (a proxy’s page) is still an ApiError, never a silent entry', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response('<html>502</html>', { status: 502 }));
    const refused = await enterWith('/auth/pin', { person: 'p1', pin: '4826' }, spaDocument(), fetcher).catch((e) => e);
    expect(refused).toBeInstanceOf(ApiError);
    expect(refused.status).toBe(502);
  });

  it('an answer without a next goes home', async () => {
    const fetcher = vi.fn().mockResolvedValue(reply(200, {}));
    expect(await enterWith('/auth/pin', { person: 'p1', pin: '4826' }, spaDocument(), fetcher)).toBe('/');
  });
});

describe('safeNext', () => {
  it.each([
    ['/sale/pos', '/sale/pos'],
    ['/sale/pos?table=3#x', '/sale/pos?table=3#x'],
    ['//evil.example/x', '/'],
    ['/\\evil.example', '/'],
    ['https://evil.example', '/'],
    ['', '/'],
    [undefined, '/'],
    [42, '/'],
  ])('%s → %s', (raw, expected) => {
    expect(safeNext(raw)).toBe(expected);
  });
});

describe('nextWithHash', () => {
  // A link with a fragment opened without a session reaches the Access page as «/login?next=/settings#data»: the
  // browser keeps the fragment on the page's own address, so it goes back on `next`.
  it.each([
    ['/settings', '#data', '/settings#data'],
    ['/settings?tab=1', '#data', '/settings?tab=1#data'],
    ['/settings', '', '/settings'],
    ['/settings#business', '#data', '/settings#business'],
    ['/', '#plan', '/#plan'],
  ])('%s + %s → %s', (next, hash, expected) => {
    expect(nextWithHash(next, hash)).toBe(expected);
  });
});

describe('createBadgeReader', () => {
  let now = 0;
  const key = (target: EventTarget, k: string, init: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(event);
    return event;
  };
  const burst = (target: EventTarget, text: string, gap = 10) => {
    for (const ch of text) {
      key(target, ch);
      now += gap;
    }
    return key(target, 'Enter');
  };

  it('a fast burst of at least four characters ended by Enter is a badge, and its Enter goes nowhere else', () => {
    const onBadge = vi.fn();
    const stop = createBadgeReader(onBadge, { target: document, now: () => now });
    const enter = burst(document, '0012345678');
    expect(onBadge).toHaveBeenCalledExactlyOnceWith('0012345678');
    expect(enter.defaultPrevented).toBe(true);
    stop();
  });

  it('a person typing (slower than the reader) is never a badge', () => {
    const onBadge = vi.fn();
    const stop = createBadgeReader(onBadge, { target: document, now: () => now });
    const enter = burst(document, '1234', BADGE_MAX_GAP_MS + 60);
    expect(onBadge).not.toHaveBeenCalled();
    expect(enter.defaultPrevented).toBe(false);
    stop();
  });

  it('three characters and an Enter is a shortcut, not a badge', () => {
    const onBadge = vi.fn();
    const stop = createBadgeReader(onBadge, { target: document, now: () => now });
    burst(document, '123');
    expect(onBadge).not.toHaveBeenCalled();
    stop();
  });

  it('a modifier or a key outside the badge alphabet breaks the burst', () => {
    const onBadge = vi.fn();
    const stop = createBadgeReader(onBadge, { target: document, now: () => now });
    for (const ch of '0012') key(document, ch);
    key(document, 'c', { ctrlKey: true });
    for (const ch of '34') key(document, ch);
    key(document, 'Enter');
    for (const ch of '0012') key(document, ch);
    key(document, ' ');
    for (const ch of '34') key(document, ch);
    key(document, 'Enter');
    expect(onBadge).not.toHaveBeenCalled();
    stop();
  });

  it('once stopped it hears nothing', () => {
    const onBadge = vi.fn();
    createBadgeReader(onBadge, { target: document, now: () => now })();
    burst(document, '0012345678');
    expect(onBadge).not.toHaveBeenCalled();
  });
});

describe('createIdleLock', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('locks once after the minutes without a touch, a key or the wheel', () => {
    const onIdle = vi.fn();
    const stop = createIdleLock(5, onIdle, { target: window, shared: memoryStorage() });
    vi.advanceTimersByTime(5 * 60_000 - 1);
    expect(onIdle).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onIdle).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(30 * 60_000);
    expect(onIdle).toHaveBeenCalledOnce();
    stop();
  });

  it.each(['pointerdown', 'keydown', 'wheel', 'touchstart'])('a %s starts the minutes again', (type) => {
    const onIdle = vi.fn();
    const stop = createIdleLock(1, onIdle, { target: window, shared: memoryStorage() });
    vi.advanceTimersByTime(50_000);
    window.dispatchEvent(new Event(type));
    vi.advanceTimersByTime(50_000);
    expect(onIdle).not.toHaveBeenCalled();
    vi.advanceTimersByTime(10_000);
    expect(onIdle).toHaveBeenCalledOnce();
    stop();
  });

  it('stopped, it never locks', () => {
    const onIdle = vi.fn();
    createIdleLock(1, onIdle, { target: window, shared: memoryStorage() })();
    vi.advanceTimersByTime(10 * 60_000);
    expect(onIdle).not.toHaveBeenCalled();
  });

  it('a tab nobody touches stays open while another tab of the browser is in use, and both lock once none is', () => {
    const shared = memoryStorage();
    const [inUse, untouched] = [new EventTarget(), new EventTarget()];
    const [onInUseIdle, onUntouchedIdle] = [vi.fn(), vi.fn()];
    const stops = [createIdleLock(1, onInUseIdle, { target: inUse, shared }), createIdleLock(1, onUntouchedIdle, { target: untouched, shared })];
    vi.advanceTimersByTime(50_000);
    inUse.dispatchEvent(new Event('keydown'));
    vi.advanceTimersByTime(59_999);
    expect(onUntouchedIdle).not.toHaveBeenCalled();
    expect(onInUseIdle).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onUntouchedIdle).toHaveBeenCalledOnce();
    expect(onInUseIdle).toHaveBeenCalledOnce();
    for (const stop of stops) stop();
  });

  it('opening another tab of the browser counts as using it', () => {
    const shared = memoryStorage();
    const [onFirstIdle, onOpenedIdle] = [vi.fn(), vi.fn()];
    const first = createIdleLock(1, onFirstIdle, { target: new EventTarget(), shared });
    vi.advanceTimersByTime(50_000);
    const opened = createIdleLock(1, onOpenedIdle, { target: new EventTarget(), shared });
    vi.advanceTimersByTime(59_999);
    expect(onFirstIdle).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onFirstIdle).toHaveBeenCalledOnce();
    expect(onOpenedIdle).toHaveBeenCalledOnce();
    first();
    opened();
  });

  it('in a browser that keeps nothing, each tab counts its own minutes', () => {
    const refusing = Object.assign(memoryStorage(), {
      getItem: () => {
        throw new DOMException('blocked', 'SecurityError');
      },
      setItem: () => {
        throw new DOMException('blocked', 'SecurityError');
      },
    });
    const target = new EventTarget();
    const onIdle = vi.fn();
    const stop = createIdleLock(1, onIdle, { target, shared: refusing });
    vi.advanceTimersByTime(50_000);
    target.dispatchEvent(new Event('pointerdown'));
    vi.advanceTimersByTime(59_999);
    expect(onIdle).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onIdle).toHaveBeenCalledOnce();
    stop();
  });
});

/** A page of the hub whose `hub-home` block is `home`. */
function withHome(home: unknown): Document {
  const doc = document.implementation.createHTMLDocument('hub');
  const block = doc.createElement('script');
  block.id = 'hub-home';
  block.type = 'application/json';
  block.textContent = JSON.stringify(home);
  doc.body.append(block);
  return doc;
}

describe('readAccess', () => {
  it('reads the session’s way in from hub-home', () => {
    const access = { credential: 'pin', switch_user: true, idle_minutes: 5 };
    expect(readAccess(withHome({ name: 'Bar', access }))).toEqual(access);
  });

  it('without it (the SaaS, a demo, an older HTML) there is no way in to tell: an account session, nothing to arm', () => {
    expect(readAccess(withHome({ name: 'Bar' }))).toEqual({ credential: 'account', switch_user: false, idle_minutes: null });
    expect(readAccess(document.implementation.createHTMLDocument('x'))).toEqual({
      credential: 'account',
      switch_user: false,
      idle_minutes: null,
    });
  });
});

describe('the «Now serving» note across the reload', () => {
  it('is told once, after the reload, and then forgotten', () => {
    const storage = memoryStorage();
    announceSwitch('Bea', storage);
    expect(takeSwitchAnnouncement(storage)).toBe('Bea');
    expect(takeSwitchAnnouncement(storage)).toBeNull();
  });

  it('a browser that keeps nothing (private window) just tells nothing', () => {
    const broken = { ...memoryStorage(), setItem: () => { throw new Error('QuotaExceededError'); } } as Storage;
    expect(() => announceSwitch('Bea', broken)).not.toThrow();
    expect(takeSwitchAnnouncement(broken)).toBeNull();
  });
});

describe('startWayIn — what the shell does with the session’s way in, once mounted', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('localStorage', memoryStorage());
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  /** The tab's live stream, with `answer` sending what `base.session.idle` re-runs to. */
  function liveStream() {
    let listener: SubListener = () => undefined;
    const leave = Object.assign(vi.fn(), { id: 'idle' });
    const subscribe = vi.fn((_op: string, _params: unknown, heard: SubListener) => ((listener = heard), leave));
    const answer = (idle_minutes: number | null) => listener({ type: 'result', data: { idle_minutes }, rev: 1 });
    return { subscribe, answer, fail: () => listener({ type: 'error', error: new ApiError(500, 'internal', '') }), leave };
  }

  function deps(storage = memoryStorage()) {
    return {
      translate: vi.fn((key: string, values?: Record<string, unknown>) => `${key} ${JSON.stringify(values ?? {})}`),
      logout: vi.fn(),
      toast: vi.fn(),
      paint: vi.fn(),
      reset: vi.fn(),
      label: () => 'Bea',
      storage,
      target: window as EventTarget,
      stream: liveStream(),
    };
  }

  const ACCOUNT = { credential: 'account', switch_user: false, idle_minutes: null };
  const NONE = { theme_mode: '', palette: '' };

  it('a till that always asks signs out after its idle minutes', () => {
    const d = deps();
    const stop = startWayIn(withHome({ access: { ...ACCOUNT, credential: 'pin', idle_minutes: 5 }, preferences: NONE }), d);
    vi.advanceTimersByTime(5 * 60_000);
    expect(d.logout).toHaveBeenCalledOnce();
    stop();
  });

  // Nobody is at the till to answer the browser, and its question would keep the session open.
  it('the idle lock leaves without the browser asking about what was not saved', () => {
    vi.mocked(leaveWithoutAsking).mockClear();
    const d = deps();
    d.logout.mockImplementation(() => expect(leaveWithoutAsking).toHaveBeenCalledOnce());
    const stop = startWayIn(withHome({ access: { ...ACCOUNT, credential: 'pin', idle_minutes: 5 }, preferences: NONE }), d);
    expect(leaveWithoutAsking).not.toHaveBeenCalled();
    vi.advanceTimersByTime(5 * 60_000);
    expect(d.logout).toHaveBeenCalledOnce();
    expect(leaveWithoutAsking).toHaveBeenCalledOnce();
    stop();
  });

  it('anywhere else nothing is armed', () => {
    const d = deps();
    const stop = startWayIn(withHome({ access: ACCOUNT, preferences: NONE }), d);
    vi.advanceTimersByTime(60 * 60_000);
    expect(d.logout).not.toHaveBeenCalled();
    stop();
  });

  // A till already open when the business changes «Ask again after inactivity» (BASE-F59, F67), without reloading.
  it('an open till follows the business’s new idle minutes from the moment they are saved', () => {
    const d = deps();
    const stop = startWayIn(withHome({ access: { ...ACCOUNT, credential: 'pin' }, preferences: NONE }), d);
    expect(d.stream.subscribe).toHaveBeenCalledWith('base.session.idle', {}, expect.any(Function));
    d.stream.answer(null);
    d.stream.answer(1);
    vi.advanceTimersByTime(60_000 - 1);
    expect(d.logout).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(d.logout).toHaveBeenCalledOnce();
    stop();
  });

  it('back to «Until sign out», the open till stops locking', () => {
    const d = deps();
    const stop = startWayIn(withHome({ access: { ...ACCOUNT, credential: 'pin', idle_minutes: 5 }, preferences: NONE }), d);
    d.stream.answer(null);
    vi.advanceTimersByTime(60 * 60_000);
    expect(d.logout).not.toHaveBeenCalled();
    stop();
  });

  it('back to the minutes it had before «Until sign out», the open till locks again', () => {
    const d = deps();
    const stop = startWayIn(withHome({ access: { ...ACCOUNT, credential: 'pin', idle_minutes: 5 }, preferences: NONE }), d);
    d.stream.answer(null);
    d.stream.answer(5);
    vi.advanceTimersByTime(5 * 60_000);
    expect(d.logout).toHaveBeenCalledOnce();
    stop();
  });

  it('the same minutes answered again (the stream reconnecting) keep counting from the last touch', () => {
    const d = deps();
    const stop = startWayIn(withHome({ access: { ...ACCOUNT, credential: 'pin', idle_minutes: 5 }, preferences: NONE }), d);
    vi.advanceTimersByTime(4 * 60_000);
    d.stream.answer(5);
    vi.advanceTimersByTime(60_000);
    expect(d.logout).toHaveBeenCalledOnce();
    stop();
  });

  it('the idle lock counts the activity of the other tabs of the browser', () => {
    const [inUse, untouched] = [deps(), deps()];
    inUse.target = new EventTarget();
    untouched.target = new EventTarget();
    const page = () => withHome({ access: { ...ACCOUNT, credential: 'pin', idle_minutes: 5 }, preferences: NONE });
    const stops = [startWayIn(page(), inUse), startWayIn(page(), untouched)];
    vi.advanceTimersByTime(4 * 60_000);
    inUse.target.dispatchEvent(new Event('pointerdown'));
    vi.advanceTimersByTime(60_000);
    expect(untouched.logout).not.toHaveBeenCalled();
    vi.advanceTimersByTime(4 * 60_000);
    expect(untouched.logout).toHaveBeenCalledOnce();
    for (const stop of stops) stop();
  });

  it('a live read that fails keeps the minutes the till had', () => {
    const d = deps();
    const stop = startWayIn(withHome({ access: { ...ACCOUNT, credential: 'pin', idle_minutes: 5 }, preferences: NONE }), d);
    d.stream.fail();
    vi.advanceTimersByTime(5 * 60_000);
    expect(d.logout).toHaveBeenCalledOnce();
    stop();
  });

  it('stopped, it leaves the live query and nothing it answers locks', () => {
    const d = deps();
    startWayIn(withHome({ access: { ...ACCOUNT, credential: 'pin' }, preferences: NONE }), d)();
    expect(d.stream.leave).toHaveBeenCalledOnce();
    d.stream.answer(1);
    vi.advanceTimersByTime(10 * 60_000);
    expect(d.logout).not.toHaveBeenCalled();
  });

  it('a page without a session in the hub (no way in) follows nothing: the stream would refuse it', () => {
    const d = deps();
    startWayIn(withHome({ name: 'Bar', preferences: NONE }), d)();
    expect(d.stream.subscribe).not.toHaveBeenCalled();
  });

  it('paints the person’s own appearance', () => {
    const d = deps();
    startWayIn(withHome({ access: ACCOUNT, preferences: { theme_mode: 'dark', palette: 'forest' } }), d)();
    expect(d.paint).toHaveBeenCalledWith('dark', 'forest');
    expect(d.reset).not.toHaveBeenCalled();
  });

  it('the business’s appearance paints nothing: the device already painted its own size', () => {
    const d = deps();
    startWayIn(withHome({ access: ACCOUNT, preferences: NONE }), d)();
    expect(d.paint).not.toHaveBeenCalled();
    expect(d.reset).not.toHaveBeenCalled();
  });

  it('after «Switch user», tells who serves now and forgets the appearance of whoever left', () => {
    const storage = memoryStorage();
    announceSwitch('Bea', storage);
    const d = deps(storage);
    startWayIn(withHome({ access: { ...ACCOUNT, credential: 'pin' }, preferences: NONE }), d)();
    expect(d.reset).toHaveBeenCalledOnce();
    expect(d.toast).toHaveBeenCalledWith('base.switchUser.nowServing {"name":"Bea"}');
    expect(takeSwitchAnnouncement(storage)).toBeNull();
  });

  it('without a switch, no toast and the browser’s own appearance stays', () => {
    const d = deps();
    startWayIn(withHome({ access: ACCOUNT, preferences: NONE }), d)();
    expect([d.toast.mock.calls.length, d.paint.mock.calls.length, d.reset.mock.calls.length]).toEqual([0, 0, 0]);
  });
});

describe('sessionChanged — what the session says of the person, read again (My profile)', () => {
  it('tells whoever listens, every time, until they stop listening', () => {
    const target = new EventTarget();
    const listener = vi.fn();
    const stop = onSessionChanged(listener, target);
    sessionChanged(target);
    sessionChanged(target);
    expect(listener).toHaveBeenCalledTimes(2);
    stop();
    sessionChanged(target);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('tells the window by default, where the entry point listens', () => {
    const listener = vi.fn();
    const stop = onSessionChanged(listener);
    sessionChanged();
    stop();
    expect(listener).toHaveBeenCalledOnce();
  });
});
