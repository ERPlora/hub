// A customer's conversation on the chat page, through base's public door: the newest messages when the page opens with a
// key, the earlier ones on demand, each message sent once (its own key, the same on a retry), the first with the
// customer's email, and the newest read again every 10 s while the page is in sight. Each read also says whether the
// customer gets the team's answers by email, and whether the business blocked the conversation.
import type { SupportChatMessage } from '@erplora/ui/components';
import { type ApiClient, ApiError } from '@erplora/ui/sdk';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick } from 'vue';

import { fakeDoor as door } from '../__tests__/mount-chat';
import { useConversation } from './useConversation';
import { type KeyDeps, useConversationKey } from './useConversationKey';

const KEY = 'k'.repeat(43);
const NOT_FOUND = new ApiError(404, 'chat.conversation_not_found', 'This link no longer opens any conversation. You can start another.');

function message(id: string, author: 'customer' | 'agent' = 'customer'): SupportChatMessage {
  return { id, author, author_name: author === 'agent' ? 'Marta' : '', text: id, created_at: '2030-03-05T10:00:00Z', attachments: [] };
}

const STORED = 'chat.key.salon-aurora';

function memory(items: Map<string, string>, hash: string): KeyDeps {
  return {
    storage: {
      getItem: (name) => items.get(name) ?? null,
      setItem: (name, value) => void items.set(name, value),
      removeItem: (name) => void items.delete(name),
    },
    location: { hash, pathname: '/p/salon-aurora/chat', search: '' },
    history: { state: null, replaceState: () => undefined },
  };
}

let visibility: DocumentVisibilityState = 'visible';
let uuids = 0;

/** The conversation of the key this browser kept (`stored`) or of a personal link's fragment (`hash`). */
function start(api: ApiClient, stored: Record<string, string> = {}, hash = '') {
  const scope = effectScope();
  const items = new Map(Object.entries(stored));
  const keys = useConversationKey('salon-aurora', memory(items, hash));
  const chat = scope.run(() =>
    useConversation(api, keys, {
      contact: () => ({ email: 'carmen@example.com', website: '' }),
      newKey: () => `uuid-${++uuids}`,
    }),
  )!;
  return { chat, keys, scope, items };
}

const flush = async () => {
  for (let i = 0; i < 5; i += 1) await Promise.resolve();
  await nextTick();
};

async function becomes(state: DocumentVisibilityState): Promise<void> {
  visibility = state;
  document.dispatchEvent(new Event('visibilitychange'));
  await flush();
}

beforeEach(() => {
  vi.useFakeTimers();
  visibility = 'visible';
  uuids = 0;
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('useConversation', () => {
  it('opens the conversation this browser keeps by its newest messages', async () => {
    const { api, calls } = door({ 'chat.public.messages': [{ messages: [message('m1'), message('m2', 'agent')], has_more: true }] });
    const { chat, scope } = start(api, { [STORED]: KEY });
    expect(chat.loading.value).toBe(true);
    await flush();
    expect(calls).toEqual([{ op: 'chat.public.messages', input: { key: KEY } }]);
    expect(chat.thread.value).toEqual({ messages: [message('m1'), message('m2', 'agent')], hasMore: true });
    expect(chat.loading.value).toBe(false);
    scope.stop();
  });

  it('asks for nothing without a key', async () => {
    const { api, calls } = door({});
    const { chat, scope } = start(api);
    await flush();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(calls).toEqual([]);
    expect(chat.loading.value).toBe(false);
    scope.stop();
  });

  it('forgets a key that opens nothing, and says why', async () => {
    const { api } = door({ 'chat.public.messages': [NOT_FOUND] });
    const { chat, keys, scope } = start(api, { [STORED]: KEY });
    await flush();
    expect(keys.key.value).toBe('');
    expect(chat.lost.value).toBe(NOT_FOUND.message);
    expect(chat.failed.value).toBe(false);
    scope.stop();
  });

  it('keeps a personal link’s key in place of the one this browser had once it opens its conversation', async () => {
    const { api, calls } = door({ 'chat.public.messages': [{ messages: [message('m1')], has_more: false }] });
    const { items, scope } = start(api, { [STORED]: 'older' }, `#${KEY}`);
    await flush();
    expect(calls[0]).toEqual({ op: 'chat.public.messages', input: { key: KEY } });
    expect(items.get(STORED)).toBe(KEY);
    scope.stop();
  });

  it('a personal link that opens nothing leaves the key this browser had, and says why', async () => {
    const { api } = door({ 'chat.public.messages': [NOT_FOUND] });
    const { chat, keys, items, scope } = start(api, { [STORED]: 'older' }, `#${KEY}`);
    await flush();
    expect([keys.key.value, chat.lost.value, items.get(STORED)]).toEqual(['', NOT_FOUND.message, 'older']);
    scope.stop();
  });

  it('keeps a personal link’s key once a message goes with it, though its first read failed', async () => {
    const busy = new ApiError(503, 'base.hub_busy', 'The business is busy.');
    const { api } = door({ 'chat.public.messages': [busy], 'chat.public.send': { key: KEY, message: message('m1') } });
    const { chat, items, scope } = start(api, { [STORED]: 'older' }, `#${KEY}`);
    await flush();
    expect([chat.failed.value, items.get(STORED)]).toEqual([true, 'older']);
    await chat.send({ text: 'Hola', attachments: [] });
    expect(items.get(STORED)).toBe(KEY);
    scope.stop();
  });

  it('says whether the customer gets the emails as each read says, and nothing before the first', async () => {
    const { api } = door({
      'chat.public.messages': [
        { messages: [message('m1')], has_more: false, emails: false },
        { messages: [message('m1')], has_more: false, emails: true },
      ],
    });
    const { chat, scope } = start(api, { [STORED]: KEY });
    expect(chat.emails.value).toBeNull();
    await flush();
    expect(chat.emails.value).toBe(false);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(chat.emails.value).toBe(true);
    scope.stop();
  });

  it('a read already on its way does not undo what the customer chose of the emails', async () => {
    let answerSecond: (page: unknown) => void = () => undefined;
    const slow = () => new Promise((resolve) => (answerSecond = resolve));
    const { api } = door({ 'chat.public.messages': [{ messages: [], has_more: false, emails: true }, slow] });
    const { chat, scope } = start(api, { [STORED]: KEY });
    await flush();
    await vi.advanceTimersByTimeAsync(10_000);
    chat.chose(false);
    answerSecond({ messages: [], has_more: false, emails: true });
    await flush();
    expect(chat.emails.value).toBe(false);
    scope.stop();
  });

  it('says whether the business blocked the conversation as each read says, and not before the first', async () => {
    const { api } = door({
      'chat.public.messages': [
        { messages: [message('m1')], has_more: false, emails: true, blocked: true },
        { messages: [message('m1')], has_more: false, emails: true, blocked: false },
      ],
    });
    const { chat, scope } = start(api, { [STORED]: KEY });
    expect(chat.blocked.value).toBe(false);
    await flush();
    expect(chat.blocked.value).toBe(true);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(chat.blocked.value).toBe(false);
    scope.stop();
  });

  it('a message refused because the business blocked the conversation says it is blocked', async () => {
    const blocked = new ApiError(403, 'chat.blocked', 'You cannot write in this chat.');
    const { api } = door({
      'chat.public.messages': [{ messages: [message('m1')], has_more: false, emails: true, blocked: false }],
      'chat.public.send': [blocked],
    });
    const { chat, keys, scope } = start(api, { [STORED]: KEY });
    await flush();
    await expect(chat.send({ text: 'Hola', attachments: [] })).rejects.toBe(blocked);
    expect([chat.blocked.value, keys.key.value]).toEqual([true, KEY]);
    scope.stop();
  });

  it('a first message refused for a blocked email leaves the page free to send with another one', async () => {
    const blocked = new ApiError(403, 'chat.blocked', 'You cannot write in this chat.', { email: 'You cannot write in this chat.' });
    const { api } = door({ 'chat.public.send': [blocked] });
    const { chat, scope } = start(api);
    await expect(chat.send({ text: 'Hola', attachments: [] })).rejects.toBe(blocked);
    expect(chat.blocked.value).toBe(false);
    scope.stop();
  });

  it('a key that opens nothing forgets that its conversation was blocked', async () => {
    const { api } = door({
      'chat.public.messages': [{ messages: [message('m1')], has_more: false, emails: true, blocked: true }, NOT_FOUND],
    });
    const { chat, scope } = start(api, { [STORED]: KEY });
    await flush();
    expect(chat.blocked.value).toBe(true);
    await vi.advanceTimersByTimeAsync(10_000);
    expect([chat.lost.value, chat.blocked.value]).toEqual([NOT_FOUND.message, false]);
    scope.stop();
  });

  it('a conversation the first message starts gets the emails', async () => {
    const { api } = door({ 'chat.public.send': [{ key: KEY, message: message('m1') }] });
    const { chat, scope } = start(api);
    await chat.send({ text: 'Hola', attachments: [] });
    expect(chat.emails.value).toBe(true);
    scope.stop();
  });

  it('says a conversation that does not load, and loads it again on «Try again»', async () => {
    const failure = new ApiError(0, 'network_error', 'No connection');
    const { api, calls } = door({ 'chat.public.messages': [failure, { messages: [message('m1')], has_more: false }] });
    const { chat, scope } = start(api, { [STORED]: KEY });
    await flush();
    expect(chat.failed.value).toBe(true);
    await chat.retry();
    expect(chat.failed.value).toBe(false);
    expect(chat.thread.value.messages).toEqual([message('m1')]);
    expect(calls).toHaveLength(2);
    scope.stop();
  });

  it('brings the earlier messages before the first one shown', async () => {
    const { api, calls } = door({
      'chat.public.messages': [
        { messages: [message('m3')], has_more: true },
        { messages: [message('m1'), message('m2')], has_more: false },
      ],
    });
    const { chat, scope } = start(api, { [STORED]: KEY });
    await flush();
    await chat.loadEarlier();
    expect(calls[1]).toEqual({ op: 'chat.public.messages', input: { key: KEY, before: 'm3' } });
    expect(chat.thread.value).toEqual({ messages: [message('m1'), message('m2'), message('m3')], hasMore: false });
    scope.stop();
  });

  it('sends the first message with the customer’s email, and keeps the key it gets', async () => {
    const { api, calls } = door({
      'chat.public.send': [{ key: KEY, message: message('m1') }, { key: KEY, message: message('m2') }],
      'chat.public.messages': [{ messages: [message('m1'), message('m2')], has_more: false }],
    });
    const { chat, keys, scope } = start(api);
    const draft = { text: 'Hola', attachments: [{ name: 'color.jpg', content_type: 'image/jpeg', data: 'AA==' }] };
    await chat.send(draft);
    expect(calls[0]).toEqual({
      op: 'chat.public.send',
      input: { key: '', email: 'carmen@example.com', website: '', ...draft, client_key: 'uuid-1' },
    });
    expect(keys.key.value).toBe(KEY);
    expect(chat.thread.value.messages).toEqual([message('m1')]);
    await chat.send({ text: '¿Y el domingo?', attachments: [] });
    expect(calls[1]).toEqual({
      op: 'chat.public.send',
      input: { key: KEY, text: '¿Y el domingo?', attachments: [], client_key: 'uuid-2' },
    });
    expect(chat.thread.value.messages.map(({ id }) => id)).toEqual(['m1', 'm2']);
    scope.stop();
  });

  it('sends a retry of a message that did not leave with the same key, so it is kept once', async () => {
    const busy = new ApiError(429, 'chat.too_many_messages', 'You have sent many messages in a row.');
    const { api, calls } = door({ 'chat.public.send': [busy, { key: KEY, message: message('m1') }] });
    const { chat, scope } = start(api);
    await expect(chat.send({ text: 'Hola', attachments: [] })).rejects.toBe(busy);
    expect(chat.thread.value.messages).toEqual([]);
    await chat.send({ text: 'Hola', attachments: [] });
    expect(calls.map(({ input }) => input.client_key)).toEqual(['uuid-1', 'uuid-1']);
    scope.stop();
  });

  it('forgets the key when a message goes to a conversation that no longer exists', async () => {
    const { api } = door({
      'chat.public.messages': [{ messages: [message('m1')], has_more: false }],
      'chat.public.send': [NOT_FOUND],
    });
    const { chat, keys, scope } = start(api, { [STORED]: KEY });
    await flush();
    await expect(chat.send({ text: 'Hola', attachments: [] })).rejects.toBe(NOT_FOUND);
    expect(keys.key.value).toBe('');
    expect(chat.lost.value).toBe(NOT_FOUND.message);
    expect(chat.thread.value.messages).toEqual([]);
    scope.stop();
  });

  it('reads the newest messages again every 10 s while the page is in sight, and stops when it goes', async () => {
    const { api, calls } = door({
      'chat.public.messages': [
        { messages: [message('m1')], has_more: false },
        { messages: [message('m1'), message('m2', 'agent')], has_more: false },
      ],
    });
    const { chat, scope } = start(api, { [STORED]: KEY });
    await flush();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(calls).toHaveLength(2);
    expect(chat.thread.value.messages.map(({ id }) => id)).toEqual(['m1', 'm2']);
    expect(chat.loading.value).toBe(false);
    await becomes('hidden');
    await vi.advanceTimersByTimeAsync(30_000);
    expect(calls).toHaveLength(2);
    await becomes('visible');
    expect(calls).toHaveLength(3);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(calls).toHaveLength(4);
    scope.stop();
    await vi.advanceTimersByTimeAsync(30_000);
    await becomes('hidden');
    await becomes('visible');
    expect(calls).toHaveLength(4);
  });

  it('starts reading again once the first message gives the conversation its key', async () => {
    const { api, calls } = door({
      'chat.public.send': [{ key: KEY, message: message('m1') }],
      'chat.public.messages': [{ messages: [message('m1'), message('m2', 'agent')], has_more: false }],
    });
    const { chat, scope } = start(api);
    await chat.send({ text: 'Hola', attachments: [] });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(calls.map(({ op }) => op)).toEqual(['chat.public.send', 'chat.public.messages']);
    expect(chat.thread.value.messages.map(({ id }) => id)).toEqual(['m1', 'm2']);
    scope.stop();
  });

  it('reads again after a message sent while a read was on its way, which may not carry it', async () => {
    let answerFirst: (page: unknown) => void = () => undefined;
    const slow = () => new Promise((resolve) => (answerFirst = resolve));
    const { api, calls } = door({
      'chat.public.messages': [slow, { messages: [message('m1'), message('m2')], has_more: false }],
      'chat.public.send': [{ key: KEY, message: message('m2') }],
    });
    const { chat, scope } = start(api, { [STORED]: KEY });
    await chat.send({ text: 'm2', attachments: [] });
    answerFirst({ messages: [message('m1')], has_more: false });
    await flush();
    expect(calls.map(({ op }) => op)).toEqual(['chat.public.messages', 'chat.public.send', 'chat.public.messages']);
    expect(chat.thread.value.messages.map(({ id }) => id)).toEqual(['m1', 'm2']);
    scope.stop();
  });
});
