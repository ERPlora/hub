// Chat → the chat page a customer opens without a session (`/chat` and `/chat/<key>`, CHAT-F06, F11, F13, F20): one
// Bootstrap card with one header, in the website's look when the business publishes it (the page's HTML wears it, base's
// `public_page`). Alone, the header has the business's logo and name with «Chat»; under the website's bar, the way back
// to the website and «Chat»; in the website's own window, the name and logo of the website's bar, «Chat» and the close
// button, whose click and Escape ask the website to close it. Every call goes through base's public door for the
// business the page's HTML names. Closed, it says so and leads to the website if there is one; a message that finds it
// closed turns the page to say so.
import { ApiError } from '@erplora/ui/sdk';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LOOK } from '../../../../base/frontend/__tests__/public-look';
import { memoryStorage } from '../../../../base/frontend/__tests__/mount-base';
import { CLOSE_WINDOW, PAGE_SHOWN } from '../../../../base/frontend/lib/public-window';
import type { PublicLook } from '../../../../base/frontend/lib/public-look';
import { type DoorAnswer, fakeDoor, mountPage, settle, startAsCarmen, writeMessage } from '../__tests__/mount-page';
import { type ConversationLink, NO_LINK } from '../composables/useConversationKey';
import type { PublicPageOut } from '../../../../frontend/generated/operation-types/chat';
import ChatPage from './ChatPage.vue';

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
const SITE: PublicLook = { ...LOOK, name: 'Pepe’s Bakery', logo_url: '/media/pepe.png' };
const READ = { messages: [], has_more: false, emails: true, blocked: false };

interface Opening {
  locale?: string;
  link?: ConversationLink;
  look?: PublicLook | null;
  framed?: boolean;
}

async function open(answers: Record<string, DoorAnswer | DoorAnswer[]>, { locale = 'en', link = NO_LINK, look = null, framed = false }: Opening = {}) {
  const { api, calls } = fakeDoor(answers);
  const door = { api, recaptchaSiteKey: '', slug: 'salon-aurora', look };
  const m = await mountPage(ChatPage, { props: { door, link, framed }, locale });
  await settle();
  const follows = (first: string, then: string) =>
    !!(m.find(first).element.compareDocumentPosition(m.find(then).element) & Node.DOCUMENT_POSITION_FOLLOWING);
  return { ...m, calls, follows };
}

beforeEach(() => {
  vi.stubGlobal('localStorage', memoryStorage());
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('ChatPage', () => {
  it('opens the business’s chat through its public door, one card whose header names it with «Chat»', async () => {
    const s = await open({ 'chat.public.page': PAGE });
    expect(s.calls).toEqual([{ op: 'chat.public.page', input: {} }]);
    expect(s.find('chat-door').classes()).toEqual(expect.arrayContaining(['card', 'chat-card', 'chat-card--alone']));
    expect(s.text('chat-door-business-name')).toBe('Salón Aurora');
    expect(s.find('chat-door-business-logo').attributes('src')).toBe('/media/salon-aurora.png');
    expect(s.text('chat-door-title')).toBe('Chat');
    expect(s.find('chat-start').exists()).toBe(true);
    expect(s.wrapper.findAll('header')).toHaveLength(1);
    expect(document.title).toBe('Chat with Salón Aurora');
  });

  it('says «Chat» from the start, while the business’s name is coming', async () => {
    const s = await open({ 'chat.public.page': () => new Promise(() => undefined) });
    expect(s.text('chat-door-loading')).toBe('Loading the chat…');
    expect([s.text('chat-door-title'), s.find('chat-door-business-name').exists()]).toEqual(['Chat', false]);
  });

  it('under the website’s bar, which names the business, says «Chat» after the way back to the website', async () => {
    const s = await open({ 'chat.public.page': PAGE, 'chat.public.messages': READ }, { look: SITE, link: { key: KEY, stopEmails: false } });
    expect(s.find('chat-door').classes()).toContain('chat-card--site');
    expect([s.find('chat-door-business-name').exists(), s.find('chat-door-business-logo').exists()]).toEqual([false, false]);
    expect(s.find('chat-door-title').element.tagName).toBe('H1');
    expect(s.follows('chat-door-back', 'chat-door-title')).toBe(true);
    expect(s.find('chat-door-close').exists()).toBe(false);
  });

  it('in the website’s own window, says whose chat it is as the website’s bar does, with the close button in the same row', async () => {
    const posted = vi.spyOn(window.parent, 'postMessage');
    const s = await open({ 'chat.public.page': PAGE }, { look: SITE, framed: true });
    expect(s.find('chat-door').classes()).toContain('chat-card--window');
    expect(s.text('chat-door-business-name')).toBe('Pepe’s Bakery');
    expect(s.find('chat-door-business-logo').attributes('src')).toBe('/media/pepe.png');
    expect(s.find('chat-door-back').exists()).toBe(false);
    const close = s.find('chat-door-close');
    expect([close.classes('btn-close'), close.attributes('aria-label'), close.attributes('title')]).toEqual([true, 'Close', 'Close']);
    expect(s.follows('chat-door-title', 'chat-door-close')).toBe(true);
    vi.stubGlobal('frameElement', document.createElement('iframe'));
    await s.press('chat-door-close');
    expect(posted).toHaveBeenCalledWith(CLOSE_WINDOW, window.location.origin);
  });

  it('in the website’s window, tells the website once it shows, with its own close button; alone, tells nobody', async () => {
    const posted = vi.spyOn(window.parent, 'postMessage');
    vi.stubGlobal('frameElement', document.createElement('iframe'));
    const s = await open({ 'chat.public.page': () => new Promise(() => undefined) }, { look: SITE, framed: true });
    expect(s.find('chat-door-close').exists()).toBe(true);
    expect(posted).toHaveBeenCalledWith(PAGE_SHOWN, window.location.origin);
    posted.mockClear();
    await open({ 'chat.public.page': PAGE });
    expect(posted).not.toHaveBeenCalled();
  });

  it('in the website’s window, Escape asks it to close too', async () => {
    const posted = vi.spyOn(window.parent, 'postMessage');
    await open({ 'chat.public.page': PAGE }, { look: SITE, framed: true });
    vi.stubGlobal('frameElement', document.createElement('iframe'));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(posted).toHaveBeenCalledWith(CLOSE_WINDOW, window.location.origin);
  });

  it('out of a window, Escape closes nothing', async () => {
    const posted = vi.spyOn(window.parent, 'postMessage');
    await open({ 'chat.public.page': PAGE });
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(posted).not.toHaveBeenCalled();
  });

  it('sends the first message through the door, with the email', async () => {
    const s = await open({ 'chat.public.page': PAGE, 'chat.public.send': SENT });
    await startAsCarmen(s);
    await writeMessage(s, 'Hola');
    expect(s.calls[1]).toMatchObject({ op: 'chat.public.send', input: { key: '', email: 'carmen@example.com', text: 'Hola' } });
    expect(localStorage.getItem('chat.key.salon-aurora')).toBe(KEY);
    expect(s.wrapper.findAll('[data-testid="support-chat-message"]')).toHaveLength(1);
  });

  it('says a closed chat, without a way to write, and leads to the published website over the whole tab', async () => {
    const s = await open({ 'chat.public.page': { ...PAGE, open: false } }, { framed: true, look: SITE });
    expect(s.text('chat-door-closed')).toContain('Salón Aurora\'s chat is not available');
    const website = s.find('chat-door-to-website');
    expect([website.attributes('href'), website.attributes('target'), website.text()]).toEqual(['/', '_top', 'Go to the website']);
    expect([s.find('chat-start').exists(), s.find('support-chat').exists()]).toEqual([false, false]);
  });

  it('leads nowhere when the business has no website, nor reads a kept conversation', async () => {
    localStorage.setItem('chat.key.salon-aurora', KEY);
    const s = await open({ 'chat.public.page': { ...PAGE, open: false, website_url: '' } });
    expect([s.find('chat-door-closed').exists(), s.find('chat-door-to-website').exists()]).toEqual([true, false]);
    expect(s.calls.map(({ op }) => op)).toEqual(['chat.public.page']);
  });

  it('closed, still asks before stopping the emails from an email’s link, `/chat/<key>?emails=off`', async () => {
    const s = await open(
      { 'chat.public.page': { ...PAGE, open: false }, 'chat.public.confirm': {}, 'chat.public.messages': READ },
      { link: { key: KEY, stopEmails: true } },
    );
    expect([s.find('chat-door-closed').exists(), s.find('chat-emails-ask').exists()]).toEqual([true, true]);
    expect(s.calls[2]).toEqual({ op: 'chat.public.messages', input: { key: KEY, limit: 1 } });
    expect(s.find('support-chat').exists()).toBe(false);
  });

  it('opens the conversation of an email’s link, `/chat/<key>`, and keeps its key for the business', async () => {
    const s = await open(
      { 'chat.public.page': PAGE, 'chat.public.confirm': {}, 'chat.public.messages': READ },
      { link: { key: KEY, stopEmails: false } },
    );
    expect(s.calls.slice(1, 3)).toEqual([
      { op: 'chat.public.confirm', input: { key: KEY } },
      { op: 'chat.public.messages', input: { key: KEY } },
    ]);
    expect(localStorage.getItem('chat.key.salon-aurora')).toBe(KEY);
  });

  it('leads back to the published website from the top, by its icon alone', async () => {
    const s = await open({ 'chat.public.page': { ...PAGE, website_url: 'https://salon-aurora.example/' } });
    const back = s.find('chat-door-back');
    expect([back.attributes('href'), back.attributes('aria-label'), back.attributes('title'), back.text()]).toEqual([
      'https://salon-aurora.example/',
      'Back to the website',
      'Back to the website',
      '',
    ]);
    expect(s.follows('chat-door-back', 'chat-door-business-name')).toBe(true);
  });

  it('has no way back without a published website', async () => {
    const s = await open({ 'chat.public.page': { ...PAGE, website_url: '' } });
    expect(s.find('chat-door-back').exists()).toBe(false);
  });

  it('says why the chat did not load, and loads it again on «Try again»', async () => {
    const s = await open({ 'chat.public.page': [new ApiError(503, 'base.hub_busy', 'The business is busy.'), PAGE] });
    expect(s.text('chat-door-error')).toContain('The chat could not be loaded');
    expect(s.text('chat-door-error')).toContain('The business is busy.');
    await s.press('chat-door-retry');
    expect([s.find('chat-door-error').exists(), s.find('chat-start').exists()]).toEqual([false, true]);
  });

  it('says the chat is not available once a message finds it closed, without a way to write', async () => {
    const closed = new ApiError(409, 'chat.closed', 'This chat is not available.');
    const s = await open({ 'chat.public.page': PAGE, 'chat.public.send': closed });
    await startAsCarmen(s);
    await writeMessage(s, 'Hola');
    expect(s.text('chat-door-closed')).toContain('Salón Aurora\'s chat is not available');
    expect(s.find('support-chat').exists()).toBe(false);
  });

  it('speaks Spanish, and names a business without a name', async () => {
    const s = await open({ 'chat.public.page': { ...PAGE, business_name: '', open: false } }, { locale: 'es' });
    expect(s.text('chat-door-closed')).toContain('El chat de este negocio no está disponible');
    expect(s.text('chat-door-to-website')).toBe('Ir a la web');
    expect(s.find('chat-door-back').attributes('aria-label')).toBe('Volver a la web');
    const framed = await open({ 'chat.public.page': PAGE }, { locale: 'es', look: SITE, framed: true });
    expect(framed.find('chat-door-close').attributes('aria-label')).toBe('Cerrar');
  });
});
