// The life of Meta's window (WHATSAPP_INBOX-F01): opened in the click, followed until erplora.com's page brings the
// one-time code back, then connected through door 11 with that code; closed, refused or blocked, it says so and
// connects nothing.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope } from 'vue';

import type { SignupOptions } from '../lib/metaSignup';
import { CLOSE_GRACE_MS, useMetaSignup } from './useMetaSignup';

const OPTIONS: SignupOptions = {
  app_id: '1234567890',
  config_id: '9876543210',
  graph_version: 'v25.0',
  redirect_uri: 'https://erplora.com/whatsapp/return',
};

let popup: { closed: boolean; close: () => void };
let opened: string[];

beforeEach(() => {
  vi.useFakeTimers();
  popup = { closed: false, close: vi.fn() };
  opened = [];
  vi.spyOn(window, 'open').mockImplementation((url) => {
    opened.push(String(url));
    return popup as unknown as Window;
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function start(connect = vi.fn().mockResolvedValue({ connected: true })) {
  const scope = effectScope();
  const signup = scope.run(() => useMetaSignup(connect, { hostname: () => 'a.localhost' }))!;
  signup.open(OPTIONS);
  const state = new URL(opened[0]).searchParams.get('state') as string;
  return { signup, connect, state, scope };
}

const back = (data: Record<string, unknown>, origin = 'https://erplora.com') =>
  window.dispatchEvent(new MessageEvent('message', { origin, data: { type: 'erplora.whatsapp.signup', ...data } }));

describe('useMetaSignup', () => {
  it('opens Meta’s window in the click and connects the code erplora.com’s page brought back', async () => {
    const { signup, connect, state } = start();
    expect(opened).toHaveLength(1);
    expect(state).toMatch(/^a\.[0-9a-f]{32}$/);
    expect(signup.step.value).toBe('waiting');

    back({ state, code: 'AQD-one-time' });
    await vi.runAllTimersAsync();

    expect(connect).toHaveBeenCalledWith({ code: 'AQD-one-time' });
    expect(signup.step.value).toBe('idle');
    expect(signup.result.value).toEqual({ connected: true });
    expect(signup.failure.value).toBeNull();
  });

  it('connects at once with the code alone: Meta’s window, opened without its SDK, never says the account', async () => {
    const { signup, connect, state } = start(vi.fn(() => new Promise(() => {})));

    back({ state, code: 'AQD' });
    await vi.advanceTimersByTimeAsync(10_000);

    expect(connect).toHaveBeenCalledWith({ code: 'AQD' });
    expect(signup.step.value).toBe('connecting');
    expect(signup.failure.value).toBeNull();
  });

  it('a window closed without finishing connects nothing and says so', async () => {
    const { signup, connect } = start();
    popup.closed = true;
    await vi.advanceTimersByTimeAsync(CLOSE_GRACE_MS + 1000);
    expect(signup.failure.value).toEqual({ reason: 'closed', message: '' });
    expect(signup.step.value).toBe('idle');
    expect(connect).not.toHaveBeenCalled();
  });

  it('Meta’s window left without finishing is a closed window, never Meta’s words', () => {
    const { signup, connect, state } = start();
    back({ state, error: 'access_denied', error_description: 'Permissions error' });
    expect(signup.failure.value).toEqual({ reason: 'closed', message: '' });
    expect(connect).not.toHaveBeenCalled();
  });

  it('Meta refusing for another reason connects nothing and keeps none of its words', () => {
    const { signup, connect, state } = start();
    back({ state, error: 'server_error', error_description: 'Something went wrong' });
    expect(signup.failure.value).toEqual({ reason: 'meta', message: '' });
    expect(connect).not.toHaveBeenCalled();
  });

  it('a code from another origin or another attempt is never connected', async () => {
    const { connect, state } = start();
    back({ state, code: 'AQD' }, 'https://evil.example');
    back({ state, code: 'AQD' }, 'https://www.facebook.com');
    back({ state: 'a.ffffffffffffffffffffffffffffffff', code: 'AQD' });
    await vi.advanceTimersByTimeAsync(5000);
    expect(connect).not.toHaveBeenCalled();
  });

  it('erplora.com refusing the connection says its reason', async () => {
    const { signup, state } = start(vi.fn().mockRejectedValue(new Error('Meta did not accept the connection: nothing was connected. Try again.')));
    back({ state, code: 'AQD' });
    await vi.runAllTimersAsync();
    expect(signup.failure.value).toEqual({ reason: 'connect', message: 'Meta did not accept the connection: nothing was connected. Try again.' });
    expect(signup.step.value).toBe('idle');
  });

  it('a browser that blocks the window says so', () => {
    vi.spyOn(window, 'open').mockReturnValue(null);
    const scope = effectScope();
    const signup = scope.run(() => useMetaSignup(vi.fn(), { hostname: () => 'a.localhost' }))!;
    signup.open(OPTIONS);
    expect(signup.failure.value).toEqual({ reason: 'blocked', message: '' });
    expect(signup.step.value).toBe('idle');
  });

  it('stops listening when the screen goes', async () => {
    const { connect, state, scope } = start();
    scope.stop();
    back({ state, code: 'AQD' });
    await vi.runAllTimersAsync();
    expect(connect).not.toHaveBeenCalled();
  });
});
