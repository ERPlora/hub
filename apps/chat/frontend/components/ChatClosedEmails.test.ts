// ChatClosedEmails (CHAT-F13, F18): with the chat closed its conversations are not shown, but the link of an email to
// stop the emails still works. The page reads only whether that conversation gets them and asks, as it does open; any
// link's key leaves the address bar, and takes the place of the kept one only once it opens its conversation.
import { ConfirmDialog } from '@erplora/ui/components';
import { type ApiClient, ApiError } from '@erplora/ui/sdk';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { click, fakeDoor as door, memoryStorage, mountChat, settle, VISITOR } from '../__tests__/mount-chat';
import ChatClosedEmails from './ChatClosedEmails.vue';

const KEY = 'k'.repeat(43);
const STORED = 'chat.key.salon-aurora';
const PATH = '/p/salon-aurora/chat';
const STOP = `${PATH}#${KEY}&emails=off`;
const NOT_FOUND = new ApiError(404, 'chat.conversation_not_found', 'This link no longer opens any conversation. You can start another.');
const READ = (emails: boolean) => ({ messages: [{ id: 'm1', author: 'agent', author_name: 'Marta', text: 'Hola', created_at: '2030-03-05T10:00:00Z', attachments: [] }], has_more: false, emails });

async function open(api: ApiClient, address = STOP) {
  window.history.replaceState(null, '', address);
  const m = await mountChat(ChatClosedEmails, { props: { api, slug: 'salon-aurora' }, session: VISITOR });
  await settle();
  const asking = () => {
    const dialog = m.wrapper.findComponent(ConfirmDialog);
    return dialog.exists() && dialog.props('open');
  };
  return { ...m, asking };
}

beforeEach(() => {
  vi.stubGlobal('localStorage', memoryStorage());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ChatClosedEmails', () => {
  it('asks before stopping the emails, having read only whether the link’s conversation gets them', async () => {
    const { api, calls } = door({ 'chat.public.messages': READ(true) });
    const s = await open(api);
    expect(calls).toEqual([{ op: 'chat.public.messages', input: { key: KEY, limit: 1 } }]);
    expect([s.asking(), window.location.hash]).toEqual([true, '']);
    expect(s.wrapper.text()).not.toContain('Hola');
  });

  it('stops them once the customer confirms, says so and keeps the link’s key', async () => {
    const { api, calls } = door({ 'chat.public.messages': READ(true), 'chat.public.set_emails': { emails: false } });
    const s = await open(api);
    await click(s.inDoc('chat-emails-ask-submit'));
    await settle();
    expect(calls.at(-1)).toEqual({ op: 'chat.public.set_emails', input: { key: KEY, emails: false } });
    expect(s.asking()).toBe(false);
    expect(s.find('chat-emails').text()).toContain('You get no emails from this conversation.');
    expect(localStorage.getItem(STORED)).toBe(KEY);
  });

  it('says the emails already stopped, with «Get them again», without asking', async () => {
    const { api } = door({ 'chat.public.messages': READ(false) });
    const s = await open(api);
    expect(s.asking()).toBe(false);
    expect(s.find('chat-emails').text()).toContain('You get no emails from this conversation.');
    expect(s.find('chat-emails-resume').exists()).toBe(true);
  });

  it('a link that opens nothing says so, asks nothing and leaves the key this browser kept', async () => {
    localStorage.setItem(STORED, 'older');
    const { api } = door({ 'chat.public.messages': NOT_FOUND });
    const s = await open(api);
    expect(s.find('chat-closed-lost').text()).toContain(NOT_FOUND.message);
    expect([s.asking(), s.find('chat-emails').exists(), localStorage.getItem(STORED)]).toEqual([false, false, 'older']);
  });

  it('says why the link’s conversation could not be read, and reads it again on «Try again»', async () => {
    const busy = new ApiError(503, 'base.hub_busy', 'The business is busy.');
    const { api } = door({ 'chat.public.messages': [busy, READ(true)] });
    const s = await open(api);
    expect(s.find('chat-closed-error').text()).toContain('The business is busy.');
    expect(s.asking()).toBe(false);
    await click(s.inDoc('chat-closed-retry'));
    await settle();
    expect([s.find('chat-closed-error').exists(), s.asking()]).toEqual([false, true]);
  });

  it('a link without the mark reads nothing and keeps nothing, but leaves the address bar', async () => {
    const { api, calls } = door({});
    const s = await open(api, `${PATH}#${KEY}`);
    expect([calls, window.location.hash, localStorage.getItem(STORED)]).toEqual([[], '', null]);
    expect(s.find('chat-emails').exists()).toBe(false);
  });
});
