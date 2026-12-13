// A customer's conversation on the chat page, through base's public door: the newest messages once the page knows its
// conversation, the earlier ones on demand, each message sent once (its own key, the same on a retry), the first with
// the customer's email, and the newest read again every 10 s while the page is in sight.
import type { SupportChatMessage } from '@erplora/ui/components';
import { type ApiClient, ApiError } from '@erplora/ui/sdk';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick, readonly, ref } from 'vue';

import { fakeDoor as door } from '../__tests__/mount-chat';
import { useConversation } from './useConversation';
import type { ConversationId } from './useConversationId';

const ID = 'c1';
const NOT_FOUND = new ApiError(404, 'chat.conversation_not_found', 'This conversation no longer exists.');

function message(id: string, author: 'customer' | 'agent' = 'customer'): SupportChatMessage {
  return { id, author, author_name: author === 'agent' ? 'Marta' : '', text: id, created_at: '2030-03-05T10:00:00Z', attachments: [] };
}

/** The conversation the page already found: ``initial``, or none. */
function chosen(initial = ''): ConversationId {
  const id = ref(initial);
  const lost = ref('');
  return {
    id: readonly(id),
    finding: readonly(ref(false)),
    lost: readonly(lost),
    found: Promise.resolve(),
    keep: (value) => {
      id.value = value;
      lost.value = '';
    },
    forget: (reason) => {
      id.value = '';
      lost.value = reason;
    },
  };
}

let visibility: DocumentVisibilityState = 'visible';
let uuids = 0;

function start(api: ApiClient, initial = '') {
  const scope = effectScope();
  const conversation = chosen(initial);
  const chat = scope.run(() =>
    useConversation(api, conversation, {
      contact: () => ({ email: 'carmen@example.com', website: '' }),
      newKey: () => `uuid-${++uuids}`,
    }),
  )!;
  return { chat, conversation, scope };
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
  it('opens the conversation the page found by its newest messages', async () => {
    const { api, calls } = door({ 'chat.public.messages': [{ messages: [message('m1'), message('m2', 'agent')], has_more: true }] });
    const { chat, scope } = start(api, ID);
    await Promise.resolve();
    expect(chat.loading.value).toBe(true);
    await flush();
    expect(calls).toEqual([{ op: 'chat.public.messages', input: { conversation_id: ID } }]);
    expect(chat.thread.value).toEqual({ messages: [message('m1'), message('m2', 'agent')], hasMore: true });
    expect(chat.loading.value).toBe(false);
    scope.stop();
  });

  it('asks for nothing without a conversation', async () => {
    const { api, calls } = door({});
    const { chat, scope } = start(api);
    await flush();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(calls).toEqual([]);
    expect(chat.loading.value).toBe(false);
    scope.stop();
  });

  it('forgets a conversation that no longer exists, and says why', async () => {
    const { api } = door({ 'chat.public.messages': [NOT_FOUND] });
    const { chat, conversation, scope } = start(api, ID);
    await flush();
    expect(conversation.id.value).toBe('');
    expect(chat.lost.value).toBe(NOT_FOUND.message);
    expect(chat.failed.value).toBe(false);
    scope.stop();
  });

  it('says a conversation that does not load, and loads it again on «Try again»', async () => {
    const failure = new ApiError(0, 'network_error', 'No connection');
    const { api, calls } = door({ 'chat.public.messages': [failure, { messages: [message('m1')], has_more: false }] });
    const { chat, scope } = start(api, ID);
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
    const { chat, scope } = start(api, ID);
    await flush();
    await chat.loadEarlier();
    expect(calls[1]).toEqual({ op: 'chat.public.messages', input: { conversation_id: ID, before: 'm3' } });
    expect(chat.thread.value).toEqual({ messages: [message('m1'), message('m2'), message('m3')], hasMore: false });
    scope.stop();
  });

  it('sends the first message with the customer’s email, and keeps the conversation it starts', async () => {
    const { api, calls } = door({
      'chat.public.send': [{ conversation_id: ID, message: message('m1') }, { conversation_id: ID, message: message('m2') }],
      'chat.public.messages': [{ messages: [message('m1'), message('m2')], has_more: false }],
    });
    const { chat, conversation, scope } = start(api);
    const draft = { text: 'Hola', attachments: [{ name: 'color.jpg', content_type: 'image/jpeg', data: 'AA==' }] };
    await chat.send(draft);
    expect(calls[0]).toEqual({
      op: 'chat.public.send',
      input: { email: 'carmen@example.com', website: '', ...draft, client_key: 'uuid-1' },
    });
    expect(conversation.id.value).toBe(ID);
    expect(chat.thread.value.messages).toEqual([message('m1')]);
    await chat.send({ text: '¿Y el domingo?', attachments: [] });
    expect(calls[1]).toEqual({
      op: 'chat.public.send',
      input: { conversation_id: ID, text: '¿Y el domingo?', attachments: [], client_key: 'uuid-2' },
    });
    expect(chat.thread.value.messages.map(({ id }) => id)).toEqual(['m1', 'm2']);
    scope.stop();
  });

  it('sends a retry of a message that did not leave with the same key, so it is kept once', async () => {
    const busy = new ApiError(429, 'chat.too_many_messages', 'You have sent many messages in a row.');
    const { api, calls } = door({ 'chat.public.send': [busy, { conversation_id: ID, message: message('m1') }] });
    const { chat, scope } = start(api);
    await expect(chat.send({ text: 'Hola', attachments: [] })).rejects.toBe(busy);
    expect(chat.thread.value.messages).toEqual([]);
    await chat.send({ text: 'Hola', attachments: [] });
    expect(calls.map(({ input }) => input.client_key)).toEqual(['uuid-1', 'uuid-1']);
    scope.stop();
  });

  it('forgets the conversation when a message goes to one that no longer exists', async () => {
    const { api } = door({
      'chat.public.messages': [{ messages: [message('m1')], has_more: false }],
      'chat.public.send': [NOT_FOUND],
    });
    const { chat, conversation, scope } = start(api, ID);
    await flush();
    await expect(chat.send({ text: 'Hola', attachments: [] })).rejects.toBe(NOT_FOUND);
    expect(conversation.id.value).toBe('');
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
    const { chat, scope } = start(api, ID);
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

  it('starts reading again once the first message starts the conversation', async () => {
    const { api, calls } = door({
      'chat.public.send': [{ conversation_id: ID, message: message('m1') }],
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
      'chat.public.send': [{ conversation_id: ID, message: message('m2') }],
    });
    const { chat, scope } = start(api, ID);
    await flush();
    await chat.send({ text: 'm2', attachments: [] });
    answerFirst({ messages: [message('m1')], has_more: false });
    await flush();
    expect(calls.map(({ op }) => op)).toEqual(['chat.public.messages', 'chat.public.send', 'chat.public.messages']);
    expect(chat.thread.value.messages.map(({ id }) => id)).toEqual(['m1', 'm2']);
    scope.stop();
  });
});
