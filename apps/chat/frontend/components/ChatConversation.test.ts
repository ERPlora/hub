// ChatConversation (CHAT-F06, F07, F11, F12): the open chat page's own part. On a first visit, the step that asks for the
// name and the email; then the conversation, the same window as ERPlora's support chat with the business's words. The
// key of the conversation stays in the browser by the business, a personal link brings it in its fragment, and one that
// opens nothing sends the customer back to the first step, saying so.
import type { SupportChatMessage } from '@erplora/ui/components';
import { type ApiClient, ApiError } from '@erplora/ui/sdk';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { pressEnter } from '../../../../base/frontend/__tests__/settings-form';
import { click, ionValue, mountChat, settle, VISITOR } from '../__tests__/mount-chat';
import ChatConversation from './ChatConversation.vue';

const KEY = 'k'.repeat(43);
const STORED = 'chat.key.salon-aurora';
const PATH = '/p/salon-aurora/chat';
const NOT_FOUND = new ApiError(404, 'chat.conversation_not_found', 'This link no longer opens any conversation. You can start another.');
const PHOTO = { id: 'a1', name: 'color.jpg', content_type: 'image/jpeg', size: 1200 };

function message(id: string, fields: Partial<SupportChatMessage> = {}): SupportChatMessage {
  return { id, author: 'customer', author_name: 'Carmen', text: id, created_at: new Date().toISOString(), attachments: [], ...fields };
}

type Answer = unknown | Error;

function door(answers: Record<string, Answer>) {
  const calls: { op: string; input: Record<string, unknown> }[] = [];
  const call = vi.fn(async (op: string, input: Record<string, unknown>) => {
    calls.push({ op, input });
    const answer = answers[op];
    if (answer instanceof Error) throw answer;
    return answer;
  });
  return { api: { call } as unknown as ApiClient, calls };
}

/** The browser's storage, which the test environment does not give. */
function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => void items.delete(key),
    setItem: (key, value) => void items.set(key, String(value)),
  };
}

async function open(api: ApiClient) {
  const m = await mountChat(ChatConversation, {
    props: { api, slug: 'salon-aurora', businessName: 'Salón Aurora', privacyPolicyUrl: 'https://erplora.com/legal/privacy/' },
    session: VISITOR,
  });
  await settle();
  const texts = () => m.wrapper.findAll('[data-testid="support-chat-message"]').map((el) => el.text());
  return { ...m, texts };
}

async function write(s: Awaited<ReturnType<typeof open>>, text: string): Promise<void> {
  s.inDoc('support-chat-input')?.dispatchEvent(new CustomEvent('ionInput', { detail: { value: text } }));
  await settle();
  await click(s.inDoc('support-chat-send'));
  await settle();
}

async function startAs(s: Awaited<ReturnType<typeof open>>): Promise<void> {
  await ionValue(s.inDoc('chat-start-name'), 'Carmen', 'ionInput');
  await ionValue(s.inDoc('chat-start-email'), 'carmen@example.com', 'ionInput');
  await pressEnter(s.inDoc('chat-start'));
  await settle();
}

beforeEach(() => {
  vi.stubGlobal('localStorage', memoryStorage());
  window.history.replaceState(null, '', PATH);
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => 'blob:hub/photo');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('ChatConversation', () => {
  it('asks a first visitor for the name and the email, then opens an empty conversation', async () => {
    const { api, calls } = door({});
    const s = await open(api);
    expect(s.find('chat-start').exists()).toBe(true);
    expect(s.find('support-chat').exists()).toBe(false);
    await startAs(s);
    expect(s.find('chat-start').exists()).toBe(false);
    expect(s.find('support-chat-empty').text()).toBe('How can we help you?');
    expect(s.find('support-chat').find('[role="log"]').exists()).toBe(false);
    expect(calls).toEqual([]);
  });

  it('sends the first message with the name and the email, and keeps the key it gets in this browser', async () => {
    const { api, calls } = door({ 'chat.public.send': { key: KEY, message: message('m1', { text: 'Hola' }) } });
    const s = await open(api);
    await startAs(s);
    await write(s, 'Hola');
    expect(calls[0].op).toBe('chat.public.send');
    expect(calls[0].input).toMatchObject({ key: '', name: 'Carmen', email: 'carmen@example.com', website: '', text: 'Hola' });
    expect(localStorage.getItem(STORED)).toBe(KEY);
    expect(s.texts()).toEqual([expect.stringContaining('Hola')]);
    expect(s.find('support-chat').find('[role="log"]').attributes('aria-label')).toBe('Chat with Salón Aurora');
  });

  it('opens the conversation this browser keeps, with who answered', async () => {
    localStorage.setItem(STORED, KEY);
    const { api, calls } = door({
      'chat.public.messages': { messages: [message('m1'), message('m2', { author: 'agent', author_name: 'Marta' })], has_more: false },
    });
    const s = await open(api);
    expect(calls[0]).toEqual({ op: 'chat.public.messages', input: { key: KEY } });
    expect(s.find('chat-start').exists()).toBe(false);
    expect(s.find('support-chat-author').text()).toBe('Marta');
    expect(s.texts()).toHaveLength(2);
  });

  it('opens a personal link’s conversation, keeps its key and wipes it from the address bar', async () => {
    window.history.replaceState(null, '', `${PATH}#${KEY}`);
    const { api, calls } = door({ 'chat.public.messages': { messages: [message('m1')], has_more: false } });
    await open(api);
    expect(calls[0]).toEqual({ op: 'chat.public.messages', input: { key: KEY } });
    expect(window.location.hash).toBe('');
    expect(window.location.pathname).toBe(PATH);
    expect(localStorage.getItem(STORED)).toBe(KEY);
  });

  it('sends a key that opens nothing back to the first step, saying so', async () => {
    localStorage.setItem(STORED, KEY);
    const { api } = door({ 'chat.public.messages': NOT_FOUND });
    const s = await open(api);
    expect(s.find('chat-start-lost').text()).toContain(NOT_FOUND.message);
    expect(localStorage.getItem(STORED)).toBeNull();
  });

  it('shows a photo in its place once it came from the mailbox', async () => {
    localStorage.setItem(STORED, KEY);
    const { api, calls } = door({
      'chat.public.messages': { messages: [message('m1', { attachments: [PHOTO] })], has_more: false },
      'chat.public.attachment': { filename: 'color.jpg', content_type: 'image/jpeg', content_base64: 'AAEC' },
    });
    const s = await open(api);
    expect(calls[1]).toEqual({ op: 'chat.public.attachment', input: { key: KEY, attachment_id: 'a1' } });
    expect(s.find('support-chat-image').find('img').attributes('src')).toBe('blob:hub/photo');
  });

  it('goes back to the first step when the server refuses the name or the email, saying it under the field', async () => {
    const refused = new ApiError(422, 'invalid_payload', 'Enter a valid email address.', { email: 'Enter a valid email address.' });
    const { api } = door({ 'chat.public.send': refused });
    const s = await open(api);
    await startAs(s);
    await write(s, 'Hola');
    const email = s.inDoc('chat-start-email') as HTMLElement & { value?: string; errorText?: string };
    expect([email.value, email.errorText]).toEqual(['carmen@example.com', 'Enter a valid email address.']);
    expect(s.find('support-chat').exists()).toBe(false);
    expect(localStorage.getItem(STORED)).toBeNull();
  });

  it('says above the box why a message did not leave, keeping what was written', async () => {
    localStorage.setItem(STORED, KEY);
    const tooMany = new ApiError(429, 'chat.too_many_messages', 'You have sent many messages in a row. Wait a few minutes and try again.');
    const { api } = door({ 'chat.public.messages': { messages: [], has_more: false }, 'chat.public.send': tooMany });
    const s = await open(api);
    await write(s, '¿Me contestáis?');
    expect(s.find('support-chat-send-failed').text()).toContain(tooMany.message);
    expect((s.inDoc('support-chat-input') as HTMLElement & { value?: string }).value).toBe('¿Me contestáis?');
  });
});
