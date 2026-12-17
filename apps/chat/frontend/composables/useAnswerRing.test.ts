// The customer's ring on the chat page: each new answer of the business rings the common chime once, also with the tab
// out of sight. What was there when the conversation opened, the customer's own messages and the earlier ones brought
// by «See earlier messages» ring nothing; what comes back after a cut rings once. Inside the website's window, closed,
// the page stays silent and what arrives meanwhile does not ring later, also in a browser without `checkVisibility`.
import type { SupportChatMessage, SupportChatThread } from '@erplora/ui/components';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick, shallowRef } from 'vue';

import { useAnswerRing } from './useAnswerRing';

type Thread = SupportChatThread<SupportChatMessage>;

function message(id: string, minute: number, author: 'customer' | 'agent' = 'agent'): SupportChatMessage {
  const at = `2030-03-05T10:${String(minute).padStart(2, '0')}:00Z`;
  return { id, author, author_name: author === 'agent' ? 'Marta' : '', text: id, created_at: at, attachments: [] };
}

const ASKS = message('c1', 0, 'customer');
const ANSWER = message('a1', 1);
const NEXT = message('a2', 2);
const THANKS = message('c2', 3, 'customer');

function ringing() {
  const play = vi.fn();
  const thread = shallowRef<Thread>({ messages: [], hasMore: false });
  const scope = effectScope();
  scope.run(() => useAnswerRing(thread, { play }));
  const shows = async (...messages: SupportChatMessage[]) => {
    thread.value = { messages, hasMore: false };
    await nextTick();
  };
  return { play, shows, scope };
}

/** The page as the frame of the website's chat window, open or closed. */
function inWindow(open: boolean): void {
  vi.stubGlobal('frameElement', { checkVisibility: () => open });
}

/** The same frame in a browser without `checkVisibility` (Safari before 17.4): a closed window's frame has no box. */
function inWindowOfAnOldSafari(open: boolean): void {
  vi.stubGlobal('frameElement', { getClientRects: () => (open ? [{ width: 400, height: 600 }] : []) });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useAnswerRing', () => {
  it('what the conversation opens with only learns; each later answer rings once', async () => {
    const { play, shows, scope } = ringing();
    await shows(ASKS, ANSWER);
    expect(play).not.toHaveBeenCalled();
    await shows(ASKS, ANSWER, NEXT);
    expect(play).toHaveBeenCalledWith({ tone: 'chime', volume: 70 });
    await shows(ASKS, ANSWER, NEXT);
    expect(play).toHaveBeenCalledTimes(1);
    scope.stop();
  });

  it('a conversation the customer starts rings for the business’s first answer', async () => {
    const { play, shows, scope } = ringing();
    await shows(ASKS);
    await shows(ASKS, ANSWER);
    expect(play).toHaveBeenCalledTimes(1);
    scope.stop();
  });

  it('the customer’s own messages ring nothing', async () => {
    const { play, shows, scope } = ringing();
    await shows(ANSWER);
    await shows(ANSWER, THANKS);
    await shows(ANSWER, THANKS, message('c3', 4, 'customer'));
    expect(play).not.toHaveBeenCalled();
    scope.stop();
  });

  it('the earlier messages «See earlier messages» brings ring nothing', async () => {
    const { play, shows, scope } = ringing();
    await shows(NEXT);
    await shows(ASKS, ANSWER, NEXT);
    expect(play).not.toHaveBeenCalled();
    scope.stop();
  });

  it('several answers back at once after a cut ring once', async () => {
    const { play, shows, scope } = ringing();
    await shows(ASKS);
    await shows(ASKS, ANSWER, NEXT, message('a3', 3));
    expect(play).toHaveBeenCalledTimes(1);
    scope.stop();
  });

  it('in the website’s window, closed, an answer rings nothing, then or once it opens again', async () => {
    const { play, shows, scope } = ringing();
    await shows(ASKS);
    inWindow(false);
    await shows(ASKS, ANSWER);
    inWindow(true);
    await shows(ASKS, ANSWER, THANKS);
    expect(play).not.toHaveBeenCalled();
    await shows(ASKS, ANSWER, THANKS, message('a4', 4));
    expect(play).toHaveBeenCalledTimes(1);
    scope.stop();
  });

  it('in a browser without checkVisibility, the open window rings and the closed one does not', async () => {
    const { play, shows, scope } = ringing();
    await shows(ASKS);
    inWindowOfAnOldSafari(false);
    await shows(ASKS, ANSWER);
    expect(play).not.toHaveBeenCalled();
    inWindowOfAnOldSafari(true);
    await shows(ASKS, ANSWER, NEXT);
    expect(play).toHaveBeenCalledTimes(1);
    scope.stop();
  });

  it('rings nothing once its page is gone', async () => {
    const { play, shows, scope } = ringing();
    await shows(ASKS);
    scope.stop();
    await shows(ASKS, ANSWER);
    expect(play).not.toHaveBeenCalled();
  });
});
