// The draft composable mounted for a test: what the Hub answers each path with (an answer, or a function that may hold
// it back), the calls to each draft operation, and a clock that moves the 2 seconds a save waits.
import { afterEach, beforeEach, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import type { DraftTarget } from '../composables/draftState';
import { useDraft } from '../composables/useDraft';
import type { DraftOut } from '../../../../frontend/generated/operation-types/email_inbox';
import { draftOut, LUCIA } from './draft-out';
import { flush, mountInbox } from './mount-inbox';

export type Answer = [number, unknown] | (() => Response | Promise<Response>);

let captured: ReturnType<typeof useDraft> | undefined;

function hostOf(target: DraftTarget, onSaved?: (saved: DraftOut) => void) {
  return defineComponent({
    setup() {
      captured = useDraft(target, onSaved);
      return () => h('div');
    },
  });
}

function answerOf(found: Answer | undefined): Response | Promise<Response> {
  if (typeof found === 'function') return found();
  const [status, body] = found ?? [200, draftOut()];
  return Response.json(body, { status });
}

/** `useDraft` on `target`, the Hub answering each path as `answers` says (a draft by default). */
export async function setupDraft(target: DraftTarget = { conversationId: 'c1' }, answers: Record<string, Answer> = {}) {
  const saved = vi.fn();
  const m = await mountInbox(hostOf(target, saved), {
    api: ({ url }) => answerOf(answers[new URL(url, 'http://a.localhost').pathname]),
  });
  if ('conversationId' in target) await m.live();
  const calls = (path: string) => m.sent().filter((call) => call.path === `/api/email_inbox/drafts/${path}`);
  return { ...m, it: captured!, calls, saved };
}

/** A reply in conversation c1, with `start` as the draft the Hub keeps there. */
export async function replyDraft(answers: Record<string, Answer> = {}, start: DraftOut | null = null) {
  const s = await setupDraft({ conversationId: 'c1' }, answers);
  await s.result('email_inbox.draft.for_conversation', { draft: start, reply_to: [LUCIA] });
  return s;
}

export async function wait(ms: number): Promise<void> {
  await vi.advanceTimersByTimeAsync(ms);
  await flush();
}

/** Each test of the file on a clock it moves, Thursday 3 December 2026 at noon. */
export function onDraftClock(): void {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
    vi.setSystemTime(new Date('2026-12-03T12:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());
}
