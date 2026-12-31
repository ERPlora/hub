// A customer's conversation on the chat page, through base's public door: the newest messages when the page opens with a
// key, the earlier ones on demand, each message sent once (its own key, the same on a retry), the first with the
// customer's email, and the newest read again every 10 s while the page is open, also out of sight, so an answer rings
// in a tab in the background. Each read also says whether the customer gets the team's answers by email, and whether
// the business blocked the conversation. A message with an email that already has its conversation keeps nothing of it.
// A personal link confirms its email before its first use; a kept key that opens nothing any more says the link to
// continue is in the email, and a personal link that opens nothing, what the Hub says.
import type { SupportChatMessage } from '../lib/ui-parts';
import { type ApiClient, ApiError } from '@erplora/ui/sdk';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick } from 'vue';

import { fakeDoor as door, keysIn } from '../__tests__/mount-page';
import { useConversation } from './useConversation';
import { type ConversationLink, NO_LINK, useConversationKey } from './useConversationKey';

const KEY = 'k'.repeat(43);
const NOT_FOUND = new ApiError(404, 'chat.conversation_not_found', 'This link no longer opens any conversation. You can start another.');
/** What the page says when the key this browser kept opens nothing any more. */
const IN_YOUR_EMAIL = 'The link to continue this conversation is in your email.';

function message(id: string, author: 'customer' | 'agent' = 'customer'): SupportChatMessage {
  return { id, author, author_name: author === 'agent' ? 'Marta' : '', text: id, created_at: '2030-03-05T10:00:00Z', attachments: [] };
}

const STORED = 'chat.key.salon-aurora';

let visibility: DocumentVisibilityState = 'visible';
let uuids = 0;

/** The conversation of the key this browser kept (`stored`) or of a personal link's (`link`). */
function start(api: ApiClient, stored: Record<string, string> = {}, link: ConversationLink = NO_LINK) {
  const scope = effectScope();
  const items = new Map(Object.entries(stored));
  const keys = useConversationKey('salon-aurora', link, keysIn(items));
  const chat = scope.run(() =>
    useConversation(api, keys, {
      contact: () => ({ email: 'carmen@example.com', website: '' }),
      newKey: () => `uuid-${++uuids}`,
      keptKeyLost: () => IN_YOUR_EMAIL,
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

  it('forgets the key it kept once it opens nothing, and says the link to continue is in the email', async () => {
    const { api } = door({ 'chat.public.messages': [NOT_FOUND] });
    const { chat, keys, items, scope } = start(api, { [STORED]: KEY });
    await flush();
    expect([keys.key.value, items.has(STORED)]).toEqual(['', false]);
    expect(chat.lost.value).toBe(IN_YOUR_EMAIL);
    expect(chat.failed.value).toBe(false);
    scope.stop();
  });

  it('stops reading at once when the next read finds its key cut, and shows nothing it had', async () => {
    const { api, calls } = door({ 'chat.public.messages': [{ messages: [message('m1')], has_more: false }, NOT_FOUND] });
    const { chat, scope } = start(api, { [STORED]: KEY });
    await flush();
    await vi.advanceTimersByTimeAsync(10_000);
    expect([chat.thread.value.messages, chat.lost.value]).toEqual([[], IN_YOUR_EMAIL]);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(calls).toHaveLength(2);
    scope.stop();
  });

  it('confirms a personal link’s email before its first read, and keeps its key in place of the one this browser had', async () => {
    const { api, calls } = door({ 'chat.public.confirm': {}, 'chat.public.messages': [{ messages: [message('m1')], has_more: false }] });
    const { items, scope } = start(api, { [STORED]: 'older' }, { key: KEY, stopEmails: false });
    await flush();
    expect(calls).toEqual([
      { op: 'chat.public.confirm', input: { key: KEY } },
      { op: 'chat.public.messages', input: { key: KEY } },
    ]);
    expect(items.get(STORED)).toBe(KEY);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(calls.map(({ op }) => op)).toEqual(['chat.public.confirm', 'chat.public.messages', 'chat.public.messages']);
    scope.stop();
  });

  it('a personal link that opens nothing leaves the key this browser had, and says what the Hub says', async () => {
    const { api, calls } = door({ 'chat.public.confirm': [NOT_FOUND] });
    const { chat, keys, items, scope } = start(api, { [STORED]: 'older' }, { key: KEY, stopEmails: false });
    await flush();
    expect([keys.key.value, chat.lost.value, items.get(STORED)]).toEqual(['', NOT_FOUND.message, 'older']);
    expect(calls.map(({ op }) => op)).toEqual(['chat.public.confirm']);
    scope.stop();
  });

  it('a personal link that opens nothing says what the Hub says, also in the browser that kept its key, and forgets it', async () => {
    const { api } = door({ 'chat.public.confirm': [NOT_FOUND], 'chat.public.messages': [NOT_FOUND] });
    const { chat, keys, items, scope } = start(api, { [STORED]: KEY }, { key: KEY, stopEmails: false });
    await flush();
    expect([keys.key.value, chat.lost.value, items.has(STORED)]).toEqual(['', NOT_FOUND.message, false]);
    scope.stop();
  });

  it('a personal link whose conversation is erased while it is open says what the Hub says', async () => {
    const { api } = door({ 'chat.public.confirm': {}, 'chat.public.messages': [{ messages: [message('m1')], has_more: false }, NOT_FOUND] });
    const { chat, items, scope } = start(api, {}, { key: KEY, stopEmails: false });
    await flush();
    await vi.advanceTimersByTimeAsync(10_000);
    expect([chat.thread.value.messages, chat.lost.value, items.has(STORED)]).toEqual([[], NOT_FOUND.message, false]);
    scope.stop();
  });

  it('confirms a personal link’s email before a message goes with it, though its first read failed, and keeps its key', async () => {
    const busy = new ApiError(503, 'base.hub_busy', 'The business is busy.');
    const { api, calls } = door({ 'chat.public.confirm': [busy, {}], 'chat.public.send': { key: KEY, message: message('m1') } });
    const { chat, items, scope } = start(api, { [STORED]: 'older' }, { key: KEY, stopEmails: false });
    await flush();
    expect([chat.failed.value, items.get(STORED)]).toEqual([true, 'older']);
    await chat.send({ text: 'Hola', attachments: [] });
    expect(calls.map(({ op }) => op)).toEqual(['chat.public.confirm', 'chat.public.confirm', 'chat.public.send']);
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
    expect([chat.lost.value, chat.blocked.value]).toEqual([IN_YOUR_EMAIL, false]);
    scope.stop();
  });

  it('says nothing of the emails of a conversation the first message starts: only the email’s link changes them', async () => {
    const { api } = door({ 'chat.public.send': [{ key: KEY, message: message('m1') }] });
    const { chat, scope } = start(api);
    await chat.send({ text: 'Hola', attachments: [] });
    expect(chat.emails.value).toBeNull();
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

  it('a message with an email that already has its conversation keeps no key, shows nothing and says where the link went', async () => {
    const { api, calls } = door({
      'chat.public.send': [
        { key: '', message: null },
        { key: KEY, message: message('m1') },
      ],
    });
    const { chat, keys, scope, items } = start(api);
    await chat.send({ text: 'Hola', attachments: [] });
    expect([keys.key.value, items.get(STORED), chat.thread.value.messages]).toEqual(['', undefined, []]);
    expect(chat.emailed.value).toBe('carmen@example.com');
    expect(calls.map(({ op }) => op)).toEqual(['chat.public.send']);
    await chat.send({ text: 'Soy otra', attachments: [] });
    expect([keys.key.value, chat.emailed.value]).toEqual([KEY, '']);
    scope.stop();
  });

  it('a link that opened nothing is no longer said once a message goes with the email', async () => {
    const { api } = door({ 'chat.public.confirm': [NOT_FOUND], 'chat.public.send': [{ key: '', message: null }] });
    const { chat, scope } = start(api, {}, { key: KEY, stopEmails: false });
    await flush();
    expect(chat.lost.value).toBe(NOT_FOUND.message);
    await chat.send({ text: 'Hola', attachments: [] });
    expect(chat.lost.value).toBe('');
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

  it('sends the same words again, once the first message was kept, as another message with a key of its own', async () => {
    const { api, calls } = door({ 'chat.public.send': [{ key: KEY, message: message('m1') }, { key: KEY, message: message('m2') }] });
    const { chat, scope } = start(api);
    await chat.send({ text: 'Gracias', attachments: [] });
    await chat.send({ text: 'Gracias', attachments: [] });
    expect(calls.map(({ input }) => input.client_key)).toEqual(['uuid-1', 'uuid-2']);
    scope.stop();
  });

  it('sends another message written after one that did not leave with a key of its own', async () => {
    const lost = new ApiError(0, 'network_error', 'Could not connect to the server.');
    const { api, calls } = door({ 'chat.public.send': [lost, { key: KEY, message: message('m1') }] });
    const { chat, scope } = start(api);
    await expect(chat.send({ text: '¿Abrís el domingo?', attachments: [] })).rejects.toBe(lost);
    await chat.send({ text: '¿Y vendéis champú?', attachments: [] });
    expect(calls.map(({ input }) => input.client_key)).toEqual(['uuid-1', 'uuid-2']);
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
    expect(chat.lost.value).toBe(IN_YOUR_EMAIL);
    expect(chat.thread.value.messages).toEqual([]);
    scope.stop();
  });

  it('reads the newest messages again every 10 s, also out of sight, and at once when the page comes back', async () => {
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
    expect(calls).toHaveLength(5);
    await becomes('visible');
    expect(calls).toHaveLength(6);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(calls).toHaveLength(7);
    scope.stop();
    await vi.advanceTimersByTimeAsync(30_000);
    await becomes('hidden');
    await becomes('visible');
    expect(calls).toHaveLength(7);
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
