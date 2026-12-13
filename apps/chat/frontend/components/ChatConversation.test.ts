// ChatConversation (CHAT-F06, F07, F11, F12): the open chat page's own part. It first finds the conversation of this
// device (its cookie, which the Hub leaves) or of an email's link, whose key comes in the fragment; without one, the step
// that asks for the email; then the conversation, the same window as ERPlora's support chat with the business's words.
// A link or a conversation that opens nothing sends the customer back to the first step, saying so.
import type { SupportChatMessage } from '@erplora/ui/components';
import { type ApiClient, ApiError } from '@erplora/ui/sdk';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  fakeDoor as door,
  mountChat,
  settle,
  startAsCarmen as startAs,
  VISITOR,
  writeMessage as write,
} from '../__tests__/mount-chat';
import ChatConversation from './ChatConversation.vue';

const KEY = 'k'.repeat(43);
const ID = 'c1';
const PATH = '/p/salon-aurora/chat';
const NONE = { 'chat.public.conversations': { conversations: [] } };
const MINE = { 'chat.public.conversations': { conversations: [{ id: ID }] } };
const GONE = new ApiError(404, 'chat.conversation_not_found', 'This conversation no longer exists.');
const LINK_GONE = new ApiError(404, 'chat.conversation_not_found', 'This link no longer opens any conversation. You can start another.');
const PHOTO = { id: 'a1', name: 'color.jpg', content_type: 'image/jpeg', size: 1200 };

function message(id: string, fields: Partial<SupportChatMessage> = {}): SupportChatMessage {
  return { id, author: 'customer', author_name: '', text: id, created_at: new Date().toISOString(), attachments: [], ...fields };
}

async function open(api: ApiClient) {
  const m = await mountChat(ChatConversation, {
    props: { api, slug: 'salon-aurora', businessName: 'Salón Aurora', privacyPolicyUrl: 'https://erplora.com/legal/privacy/', recaptchaSiteKey: '' },
    session: VISITOR,
  });
  await settle();
  const texts = () => m.wrapper.findAll('[data-testid="support-chat-message"]').map((el) => el.text());
  return { ...m, texts };
}

beforeEach(() => {
  window.history.replaceState(null, '', PATH);
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => 'blob:hub/photo');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('ChatConversation', () => {
  it('waits while it finds the device’s conversation', async () => {
    const { api } = door({ 'chat.public.conversations': () => new Promise(() => undefined) });
    const s = await open(api);
    expect(s.find('chat-finding').exists()).toBe(true);
    expect(s.find('chat-start').exists()).toBe(false);
  });

  it('asks a first visitor for the email, then opens an empty conversation', async () => {
    const { api, calls } = door(NONE);
    const s = await open(api);
    expect(s.find('chat-start').exists()).toBe(true);
    expect(s.find('support-chat').exists()).toBe(false);
    await startAs(s);
    expect(s.find('chat-start').exists()).toBe(false);
    expect(s.find('support-chat-empty').text()).toBe('How can we help you?');
    expect(s.find('support-chat').find('[role="log"]').exists()).toBe(false);
    expect(calls.map(({ op }) => op)).toEqual(['chat.public.conversations']);
  });

  it('sends the first message with the email, and goes on in the conversation it starts', async () => {
    const { api, calls } = door({ ...NONE, 'chat.public.send': { conversation_id: ID, message: message('m1', { text: 'Hola' }) } });
    const s = await open(api);
    await startAs(s);
    await write(s, 'Hola');
    expect(calls[1].op).toBe('chat.public.send');
    expect(calls[1].input).toMatchObject({ email: 'carmen@example.com', website: '', text: 'Hola' });
    expect(calls[1].input).not.toHaveProperty('name');
    expect(s.texts()).toEqual([expect.stringContaining('Hola')]);
    expect(s.find('support-chat').find('[role="log"]').attributes('aria-label')).toBe('Chat with Salón Aurora');
  });

  it('opens the newest conversation of this device, with who answered', async () => {
    const { api, calls } = door({
      ...MINE,
      'chat.public.messages': { messages: [message('m1'), message('m2', { author: 'agent', author_name: 'Marta' })], has_more: false },
    });
    const s = await open(api);
    expect(calls[1]).toEqual({ op: 'chat.public.messages', input: { conversation_id: ID } });
    expect(s.find('chat-start').exists()).toBe(false);
    expect(s.find('support-chat-author').text()).toBe('Marta');
    expect(s.texts()).toHaveLength(2);
  });

  it('opens an email link’s conversation and wipes its key from the address bar', async () => {
    window.history.replaceState(null, '', `${PATH}#${KEY}`);
    const { api, calls } = door({
      'chat.public.open': { conversation_id: ID },
      'chat.public.messages': { messages: [message('m1')], has_more: false },
    });
    await open(api);
    expect(calls.slice(0, 2)).toEqual([
      { op: 'chat.public.open', input: { key: KEY } },
      { op: 'chat.public.messages', input: { conversation_id: ID } },
    ]);
    expect(window.location.hash).toBe('');
    expect(window.location.pathname).toBe(PATH);
  });

  it('sends a link that opens nothing back to the first step, saying so', async () => {
    window.history.replaceState(null, '', `${PATH}#${KEY}`);
    const { api } = door({ 'chat.public.open': LINK_GONE });
    const s = await open(api);
    expect(s.find('chat-start-lost').text()).toContain(LINK_GONE.message);
  });

  it('sends a conversation that no longer exists back to the first step, saying so', async () => {
    const { api } = door({ ...MINE, 'chat.public.messages': GONE });
    const s = await open(api);
    expect(s.find('chat-start-lost').text()).toContain(GONE.message);
  });

  it('shows a photo in its place once it came from the business’s file store', async () => {
    const { api, calls } = door({
      ...MINE,
      'chat.public.messages': { messages: [message('m1', { attachments: [PHOTO] })], has_more: false },
      'chat.public.attachment': { filename: 'color.jpg', content_type: 'image/jpeg', content_base64: 'AAEC' },
    });
    const s = await open(api);
    expect(calls[2]).toEqual({ op: 'chat.public.attachment', input: { conversation_id: ID, attachment_id: 'a1' } });
    expect(s.find('support-chat-image').find('img').attributes('src')).toBe('blob:hub/photo');
  });

  it('goes back to the first step when the server refuses the email, saying it under the field', async () => {
    const refused = new ApiError(422, 'invalid_payload', 'Enter a valid email address.', { email: 'Enter a valid email address.' });
    const { api } = door({ ...NONE, 'chat.public.send': refused });
    const s = await open(api);
    await startAs(s);
    await write(s, 'Hola');
    const email = s.inDoc('chat-start-email') as HTMLElement & { value?: string; errorText?: string };
    expect([email.value, email.errorText]).toEqual(['carmen@example.com', 'Enter a valid email address.']);
    expect(s.find('support-chat').exists()).toBe(false);
  });

  it('says above the box why a message did not leave, keeping what was written', async () => {
    const tooMany = new ApiError(429, 'chat.too_many_messages', 'You have sent many messages in a row. Wait a few minutes and try again.');
    const { api } = door({ ...MINE, 'chat.public.messages': { messages: [], has_more: false }, 'chat.public.send': tooMany });
    const s = await open(api);
    await write(s, '¿Me contestáis?');
    expect(s.find('support-chat-send-failed').text()).toContain(tooMany.message);
    expect((s.inDoc('support-chat-input') as HTMLElement & { value?: string }).value).toBe('¿Me contestáis?');
  });
});
