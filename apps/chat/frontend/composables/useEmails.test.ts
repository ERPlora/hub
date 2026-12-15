// Whether the customer gets the team's answers by email (CHAT-F18). The link to stop them only makes the page ask: the
// emails stop once the customer confirms, so a program that opens the links of an email stops nothing. Under the
// conversation the customer asks for them again.
import { type ApiClient, ApiError } from '@erplora/ui/sdk';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick } from 'vue';

import { type DoorAnswer, fakeDoor as door } from '../__tests__/mount-chat';
import { useConversation } from './useConversation';
import { useConversationKey } from './useConversationKey';
import { useEmails } from './useEmails';

const KEY = 'k'.repeat(43);
const NOT_FOUND = new ApiError(404, 'chat.conversation_not_found', 'This link no longer opens any conversation. You can start another.');
const BUSY = new ApiError(503, 'base.hub_busy', 'The business is busy. Try again in a moment.');
const READ = (emails: boolean) => ({ messages: [], has_more: false, emails });
const SENT = { id: 'm1', author: 'customer', author_name: '', text: 'Hola', created_at: '2030-03-05T10:00:00Z', attachments: [] };

function start(answers: Record<string, DoorAnswer | DoorAnswer[]>, hash = '') {
  const { api, calls } = door(answers);
  const items = new Map([['chat.key.salon-aurora', KEY]]);
  const scope = effectScope();
  const keys = useConversationKey('salon-aurora', {
    storage: {
      getItem: (name) => items.get(name) ?? null,
      setItem: (name, value) => void items.set(name, value),
      removeItem: (name) => void items.delete(name),
    },
    location: { hash, pathname: '/p/salon-aurora/chat', search: '' },
    history: { state: null, replaceState: () => undefined },
  });
  const { chat, emails } = scope.run(() => {
    const conversation = useConversation(api as ApiClient, keys, { contact: () => ({ email: 'carmen@example.com', website: '' }) });
    return { chat: conversation, emails: useEmails(api as ApiClient, keys, conversation) };
  })!;
  return { chat, emails, keys, calls, scope };
}

const flush = async () => {
  for (let i = 0; i < 5; i += 1) await Promise.resolve();
  await nextTick();
};

const setEmails = (calls: { op: string; input: Record<string, unknown> }[]) => calls.filter(({ op }) => op === 'chat.public.set_emails');

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('useEmails', () => {
  it('asks nothing without the link to stop the emails', async () => {
    const { emails, scope } = start({ 'chat.public.messages': READ(true) });
    await flush();
    expect(emails.asking.value).toBe(false);
    scope.stop();
  });

  it('asks once the conversation of the link to stop them is read, and «Cancel» stops nothing', async () => {
    const { chat, emails, calls, scope } = start({ 'chat.public.messages': READ(true) }, `#${KEY}&emails=off`);
    expect(emails.asking.value).toBe(false);
    await flush();
    expect(emails.asking.value).toBe(true);
    emails.cancel();
    expect(emails.asking.value).toBe(false);
    expect(setEmails(calls)).toEqual([]);
    expect(chat.emails.value).toBe(true);
    scope.stop();
  });

  it('stops the emails once the customer confirms', async () => {
    const { chat, emails, calls, scope } = start(
      { 'chat.public.messages': READ(true), 'chat.public.set_emails': { emails: false } },
      `#${KEY}&emails=off`,
    );
    await flush();
    await emails.stop();
    expect(setEmails(calls)).toEqual([{ op: 'chat.public.set_emails', input: { key: KEY, emails: false } }]);
    expect([chat.emails.value, emails.asking.value, emails.error.value]).toEqual([false, false, null]);
    scope.stop();
  });

  it('keeps asking with the reason when the choice could not be kept, and keeps it on a second try', async () => {
    const { chat, emails, scope } = start(
      { 'chat.public.messages': READ(true), 'chat.public.set_emails': [BUSY, { emails: false }] },
      `#${KEY}&emails=off`,
    );
    await flush();
    await emails.stop();
    expect([chat.emails.value, emails.asking.value, emails.error.value]).toEqual([true, true, BUSY]);
    await emails.stop();
    expect([chat.emails.value, emails.asking.value, emails.error.value]).toEqual([false, false, null]);
    scope.stop();
  });

  it('asks nothing of a customer who already stopped them', async () => {
    const { emails, scope } = start({ 'chat.public.messages': READ(false) }, `#${KEY}&emails=off`);
    await flush();
    expect(emails.asking.value).toBe(false);
    scope.stop();
  });

  it('asks nothing when the link opens no conversation, nor of the one the customer starts after', async () => {
    const { chat, emails, keys, scope } = start(
      { 'chat.public.messages': [NOT_FOUND, READ(true)], 'chat.public.send': { key: 'n'.repeat(43), message: SENT } },
      `#${KEY}&emails=off`,
    );
    await flush();
    expect([keys.key.value, emails.asking.value]).toEqual(['', false]);
    await chat.send({ text: 'Hola', attachments: [] });
    expect([chat.emails.value, emails.asking.value]).toEqual([true, false]);
    scope.stop();
  });

  it('asks for them again, saying why when it could not', async () => {
    const { chat, emails, calls, scope } = start({
      'chat.public.messages': READ(false),
      'chat.public.set_emails': [BUSY, { emails: true }],
    });
    await flush();
    await emails.resume();
    expect([chat.emails.value, emails.error.value]).toEqual([false, BUSY]);
    await emails.resume();
    expect(setEmails(calls).at(-1)).toEqual({ op: 'chat.public.set_emails', input: { key: KEY, emails: true } });
    expect([chat.emails.value, emails.error.value]).toEqual([true, null]);
    scope.stop();
  });

  it('forgets a conversation that no longer exists, saying so', async () => {
    const { chat, emails, keys, scope } = start({ 'chat.public.messages': READ(false), 'chat.public.set_emails': NOT_FOUND });
    await flush();
    await emails.resume();
    expect([keys.key.value, chat.lost.value, chat.emails.value, emails.error.value]).toEqual(['', NOT_FOUND.message, null, null]);
    scope.stop();
  });

  it('says it is saving while the choice is on its way', async () => {
    let answer: (out: unknown) => void = () => undefined;
    const { emails, scope } = start({
      'chat.public.messages': READ(false),
      'chat.public.set_emails': () => new Promise((resolve) => (answer = resolve)),
    });
    await flush();
    const resuming = emails.resume();
    expect(emails.pending.value).toBe(true);
    answer({ emails: true });
    await resuming;
    expect(emails.pending.value).toBe(false);
    scope.stop();
  });
});
