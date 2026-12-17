// Chat → the chat page a customer opens without a session (`/chat` and `/chat/<key>`, CHAT-F06, F11, F13): the
// business's logo and name with «Chat» on top, with the way back to its website when it has one published, and every
// call through base's public door for the business the page's HTML names (its addresses are `lib/door.test.ts`'s), never
// the team's API nor its live stream. Closed, it says so and leads to the website if there is one; a message that finds
// it closed turns the page to say so. In the website's own window the page is a frame, with no way back of its own.
import { ConfirmDialog } from '@erplora/ui/components';
import { ApiError, resetRecaptcha } from '@erplora/ui/sdk';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  CHAT_MESSAGES,
  click,
  type DoorAnswer,
  fakeDoor,
  memoryStorage,
  mountInShell,
  settle,
  startAsCarmen,
  VISITOR,
  writeMessage,
} from '../__tests__/mount-chat';
import { openDoor } from '../lib/door';
import type { PublicPageOut } from '../operations';
import PublicChatPage from './PublicChatPage.vue';

vi.mock('../lib/door', () => ({ openDoor: vi.fn() }));

const KEY = 'k'.repeat(43);
const PAGE: PublicPageOut = {
  business_name: 'Salón Aurora',
  logo_url: '/media/salon-aurora.png',
  privacy_policy_url: 'https://erplora.com/legal/privacy/',
  open: true,
  website_button: true,
  website_url: '/',
};
const SENT = {
  key: KEY,
  message: { id: 'm1', author: 'customer', author_name: '', text: 'Hola', created_at: new Date().toISOString(), attachments: [] },
};

/** The business's door answers by operation, its page with reCAPTCHA's site key when given; returns what the page
 *  called it with. */
function door(answers: Record<string, DoorAnswer | DoorAnswer[]>, recaptchaSiteKey = '') {
  const fake = fakeDoor(answers);
  vi.mocked(openDoor).mockReturnValue({ api: fake.api, recaptchaSiteKey, slug: 'salon-aurora' });
  return fake.calls;
}

async function open(locale: 'en' | 'es' = 'en', path = '/chat') {
  const page = { component: { template: '<div />' }, meta: { auth: false, chrome: false } };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/chat', ...page }, { path: '/chat/:key([A-Za-z0-9_-]{43})', ...page }],
  });
  const m = await mountInShell(
    PublicChatPage,
    { locale, session: VISITOR },
    { path, session: VISITOR, router, messages: CHAT_MESSAGES, inDocFrom: 'component' },
  );
  await settle();
  await settle();
  const follows = (first: string, then: string) =>
    !!(m.inDoc(first)!.compareDocumentPosition(m.inDoc(then)!) & Node.DOCUMENT_POSITION_FOLLOWING);
  return { ...m, follows };
}

beforeEach(() => {
  vi.stubGlobal('localStorage', memoryStorage());
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.mocked(openDoor).mockReset();
});

describe('PublicChatPage', () => {
  it('opens the business’s chat through its public door, never the team’s API nor its live stream', async () => {
    const calls = door({ 'chat.public.page': PAGE });
    const s = await open();
    expect(vi.mocked(openDoor)).toHaveBeenCalledOnce();
    expect(calls).toEqual([{ op: 'chat.public.page', input: {} }]);
    expect(s.find('chat-door-business-name').text()).toBe('Salón Aurora');
    expect(s.find('chat-door-business-logo').attributes('src')).toBe('/media/salon-aurora.png');
    expect(s.find('chat-door-title').text()).toBe('Chat');
    expect(s.find('chat-start').exists()).toBe(true);
    expect(s.sent()).toEqual([]);
    expect(s.client.stream.subscriptions('base.business.get')).toEqual([]);
  });

  it('sends the first message through the door, with the email', async () => {
    const calls = door({ 'chat.public.page': PAGE, 'chat.public.send': SENT });
    const s = await open();
    await startAsCarmen(s);
    await writeMessage(s, 'Hola');
    expect(calls[1]).toMatchObject({ op: 'chat.public.send', input: { key: '', email: 'carmen@example.com', text: 'Hola' } });
    expect(localStorage.getItem('chat.key.salon-aurora')).toBe(KEY);
    expect(s.wrapper.findAll('[data-testid="support-chat-message"]')).toHaveLength(1);
  });

  it('says a closed chat, without a way to write, and leads to the published website', async () => {
    door({ 'chat.public.page': { ...PAGE, open: false } });
    const s = await open();
    expect(s.find('chat-door-closed').text()).toContain('Salón Aurora\'s chat is not available');
    expect((s.inDoc('chat-door-to-website') as HTMLElement & { href?: string }).href).toBe('/');
    expect(s.find('chat-door-to-website').text()).toBe('Go to the website');
    // In the website's own window the page is a frame: the website opens over the whole tab, not inside the window.
    expect((s.inDoc('chat-door-to-website') as HTMLElement & { target?: string }).target).toBe('_top');
    expect([s.find('chat-start').exists(), s.find('support-chat').exists()]).toEqual([false, false]);
  });

  it('leads nowhere when the business has no website, nor reads a kept conversation', async () => {
    localStorage.setItem('chat.key.salon-aurora', KEY);
    const calls = door({ 'chat.public.page': { ...PAGE, open: false, website_url: '' } });
    const s = await open();
    expect(s.find('chat-door-closed').exists()).toBe(true);
    expect(s.find('chat-door-to-website').exists()).toBe(false);
    expect(calls.map(({ op }) => op)).toEqual(['chat.public.page']);
  });

  it('closed, still asks before stopping the emails from an email’s link, `/chat/<key>?emails=off`', async () => {
    const calls = door({
      'chat.public.page': { ...PAGE, open: false },
      'chat.public.confirm': {},
      'chat.public.messages': { messages: [], has_more: false, emails: true },
    });
    const s = await open('en', `/chat/${KEY}?emails=off`);
    expect(s.find('chat-door-closed').exists()).toBe(true);
    expect(s.wrapper.findComponent(ConfirmDialog).props('open')).toBe(true);
    expect(calls.map(({ op }) => op)).toEqual(['chat.public.page', 'chat.public.confirm', 'chat.public.messages']);
    expect(calls[2]).toEqual({ op: 'chat.public.messages', input: { key: KEY, limit: 1 } });
    expect(s.find('support-chat').exists()).toBe(false);
  });

  it('opens the conversation of an email’s link, `/chat/<key>`, and keeps its key for the business', async () => {
    const calls = door({
      'chat.public.page': PAGE,
      'chat.public.confirm': {},
      'chat.public.messages': { messages: [], has_more: false, emails: true },
    });
    await open('en', `/chat/${KEY}`);
    expect(calls.slice(1, 3)).toEqual([
      { op: 'chat.public.confirm', input: { key: KEY } },
      { op: 'chat.public.messages', input: { key: KEY } },
    ]);
    expect(localStorage.getItem('chat.key.salon-aurora')).toBe(KEY);
  });

  it('leads back to the published website from the top, by its icon alone', async () => {
    door({ 'chat.public.page': { ...PAGE, website_url: 'https://salon-aurora.example/' } });
    const s = await open();
    const back = s.inDoc('chat-door-back') as HTMLElement & { href?: string };
    expect(back.href).toBe('https://salon-aurora.example/');
    expect([back.getAttribute('aria-label'), back.getAttribute('title')]).toEqual(['Back to the website', 'Back to the website']);
    expect(back.textContent?.trim()).toBe('');
    expect(s.follows('chat-door-back', 'chat-door-business-name')).toBe(true);
  });

  it('has no way back without a published website', async () => {
    door({ 'chat.public.page': { ...PAGE, website_url: '' } });
    const s = await open();
    expect(s.inDoc('chat-door-back')).toBeNull();
  });

  it('has no way back of its own in the website’s window, whose close button is there', async () => {
    vi.stubGlobal('frameElement', { checkVisibility: () => true });
    door({ 'chat.public.page': PAGE });
    const s = await open();
    expect(s.find('chat-door-business-name').exists()).toBe(true);
    expect(s.inDoc('chat-door-back')).toBeNull();
  });

  it('says why the chat did not load, and loads it again on «Try again»', async () => {
    door({ 'chat.public.page': [new ApiError(503, 'base.hub_busy', 'The business is busy.'), PAGE] });
    const s = await open();
    expect(s.find('chat-door-error').text()).toContain('The chat could not be loaded');
    expect(s.find('chat-door-error').text()).toContain('The business is busy.');
    await click(s.inDoc('chat-door-retry'));
    await settle();
    expect(s.find('chat-door-error').exists()).toBe(false);
    expect(s.find('chat-start').exists()).toBe(true);
  });

  it('loads Google’s script with the conversation while reCAPTCHA checks its messages, and says nothing of it', async () => {
    // Google's script, already on the page: its `ready` says the conversation asked for it.
    const ready = vi.fn((done: () => void) => done());
    vi.stubGlobal('grecaptcha', { enterprise: { ready, execute: async () => 'tok' } });
    door({ 'chat.public.page': PAGE }, 'site-key');
    const s = await open('es');
    expect(ready).toHaveBeenCalledOnce();
    expect(s.wrapper.text()).not.toContain('reCAPTCHA');
    // The box keeps clear of the badge in the bottom right corner.
    expect(s.wrapper.get('.chat-conversation').classes()).toContain('chat-conversation--protected');
    resetRecaptcha();
  });

  it('loads nothing of Google while reCAPTCHA is off', async () => {
    door({ 'chat.public.page': PAGE });
    const s = await open();
    expect(s.find('support-chat').exists()).toBe(true);
    expect(document.querySelector('script[src*="recaptcha"]')).toBeNull();
    expect(s.wrapper.get('.chat-conversation').classes()).not.toContain('chat-conversation--protected');
  });

  it('says the chat is not available once a message finds it closed, without a way to write', async () => {
    const closed = new ApiError(409, 'chat.closed', 'This chat is not available.');
    door({ 'chat.public.page': PAGE, 'chat.public.send': closed });
    const s = await open();
    await startAsCarmen(s);
    await writeMessage(s, 'Hola');
    expect(s.find('chat-door-closed').text()).toContain('Salón Aurora\'s chat is not available');
    expect(s.find('support-chat').exists()).toBe(false);
  });

  it('speaks Spanish, and names a business without a name', async () => {
    door({ 'chat.public.page': { ...PAGE, business_name: '', open: false } });
    const s = await open('es');
    expect(s.find('chat-door-closed').text()).toContain('El chat de este negocio no está disponible');
    expect(s.find('chat-door-to-website').text()).toBe('Ir a la web');
    expect(s.inDoc('chat-door-back')?.getAttribute('aria-label')).toBe('Volver a la web');
  });
});
