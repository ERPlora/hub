// The life of Meta's window (WhatsApp Embedded Signup) from Settings (WHATSAPP_INBOX-F01, F02): `open` runs in the
// click (a window opened after an await is blocked by the browser), then this page follows the window until
// erplora.com's return page brings the one-time code back (lib/metaSignup.ts), and hands it at once to `connect`
// (door 11, `whatsapp_inbox.channel.connect`), which asks Meta for the account and the number chosen.
// Closed, refused or blocked: `failure` says why and nothing is connected.
import { onScopeDispose, ref, shallowRef } from 'vue';

import { dialogUrl, newState, readReturn, type SignupOptions } from '../lib/metaSignup';

/** What door 11 receives: the window's one-time code. */
export interface SignupWindow {
  code: string;
}

export type SignupStep = 'idle' | 'waiting' | 'connecting';

/** Why nothing was connected: the browser blocked the window, it was closed (or left without finishing), Meta
 *  refused, or erplora.com refused the connection (with its message, already in the reader's language). */
export interface SignupFailure {
  reason: 'blocked' | 'closed' | 'meta' | 'connect';
  message: string;
}

/** How long a closed window still may bring its code (erplora.com's page posts it, then closes itself). */
export const CLOSE_GRACE_MS = 1500;
const POLL_MS = 500;
const WINDOW_NAME = 'erplora-whatsapp-signup';
const WINDOW_FEATURES = 'popup,width=640,height=760';

export function useMetaSignup<T>(
  connect: (window: SignupWindow) => Promise<T>,
  env: { hostname: () => string } = { hostname: () => window.location.hostname },
) {
  const step = ref<SignupStep>('idle');
  const failure = ref<SignupFailure | null>(null);
  const result = shallowRef<T | null>(null);

  let options: SignupOptions | null = null;
  let state = '';
  let popup: Window | null = null;
  let poll: ReturnType<typeof setInterval> | undefined;

  function stop(): void {
    window.removeEventListener('message', onMessage);
    clearInterval(poll);
    poll = undefined;
  }

  function fail(reason: SignupFailure['reason'], message = ''): void {
    stop();
    step.value = 'idle';
    failure.value = { reason, message };
  }

  async function finish(code: string): Promise<void> {
    stop();
    step.value = 'connecting';
    try {
      result.value = await connect({ code });
      step.value = 'idle';
    } catch (error) {
      fail('connect', error instanceof Error ? error.message : String(error));
    }
  }

  function onMessage(event: MessageEvent): void {
    if (step.value !== 'waiting' || !options) return;
    const brought = readReturn(event, options, state);
    if (!brought) return;
    if (brought.error) {
      // OAuth's answer when the person leaves Meta's window without finishing.
      fail(brought.error === 'access_denied' ? 'closed' : 'meta');
      return;
    }
    void finish(brought.code);
  }

  function open(given: SignupOptions): void {
    stop();
    failure.value = null;
    result.value = null;
    options = given;
    state = newState(env.hostname());
    popup = window.open(dialogUrl(given, state), WINDOW_NAME, WINDOW_FEATURES);
    if (!popup) {
      fail('blocked');
      return;
    }
    step.value = 'waiting';
    window.addEventListener('message', onMessage);
    let closedSince: number | null = null;
    poll = setInterval(() => {
      if (!popup?.closed) return;
      closedSince ??= Date.now();
      if (Date.now() - closedSince >= CLOSE_GRACE_MS) fail('closed');
    }, POLL_MS);
  }

  onScopeDispose(stop);

  return { step, failure, result, open };
}
