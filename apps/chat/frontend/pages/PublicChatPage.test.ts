// Chat → the chat page a customer opens without a session (`/p/<slug>/chat`, CHAT-F06, F13): the business's logo and
// name with «Chat» on top, and every call through base's public door (`/p/<slug>/api/<operation>`, the input as the
// JSON body), never the team's API nor its live stream. Closed, it says so and leads to the website if there is one.
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { pressEnter } from '../../../../base/frontend/__tests__/settings-form';
import { CHAT_MESSAGES, click, ionValue, mountInShell, settle, VISITOR } from '../__tests__/mount-chat';
import type { PublicPageOut } from '../operations';
import PublicChatPage from './PublicChatPage.vue';

const KEY = 'k'.repeat(43);
const DOOR = '/p/salon-aurora/api/';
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
  message: { id: 'm1', author: 'customer', author_name: 'Carmen', text: 'Hola', created_at: new Date().toISOString(), attachments: [] },
};

/** What the page posted through the door: the operation and its body. */
let posted: { op: string; body: unknown }[] = [];

/** The door answers by operation, each a list taken in turn (the last one repeats). */
function door(answers: Record<string, [number, unknown][]>): void {
  posted = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      const op = url.startsWith(DOOR) ? url.slice(DOOR.length) : url;
      posted.push({ op, body: JSON.parse(String(init.body ?? 'null')) });
      const list = answers[op] ?? [[404, { error: { code: 'not_found', message: 'Not found' } }]];
      const [status, body] = (list.length > 1 ? list.shift() : list[0]) as [number, unknown];
      return Response.json(body, { status });
    }),
  );
}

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

async function open(locale: 'en' | 'es' = 'en') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/p/:slug/chat', component: { template: '<div />' }, meta: { auth: false, chrome: false } }],
  });
  const m = await mountInShell(
    PublicChatPage,
    { locale, session: VISITOR },
    { path: '/p/salon-aurora/chat', session: VISITOR, router, messages: CHAT_MESSAGES, inDocFrom: 'component' },
  );
  await settle();
  await settle();
  return m;
}

beforeEach(() => {
  document.cookie = 'hub_csrftoken=tok';
  vi.stubGlobal('localStorage', memoryStorage());
  window.history.replaceState(null, '', '/p/salon-aurora/chat');
});

afterEach(() => vi.unstubAllGlobals());

describe('PublicChatPage', () => {
  it('opens the business’s chat through the public door, never the team’s API nor its live stream', async () => {
    door({ 'chat.public.page': [[200, PAGE]] });
    const s = await open();
    expect(posted).toEqual([{ op: 'chat.public.page', body: {} }]);
    expect(s.find('chat-door-business-name').text()).toBe('Salón Aurora');
    expect(s.find('chat-door-business-logo').attributes('src')).toBe('/media/salon-aurora.png');
    expect(s.find('chat-door-title').text()).toBe('Chat');
    expect(s.find('chat-start').exists()).toBe(true);
    expect(s.sent()).toEqual([]);
    expect(s.client.stream.subscriptions('base.business.get')).toEqual([]);
  });

  it('sends the first message through the door, with the name and the email', async () => {
    door({ 'chat.public.page': [[200, PAGE]], 'chat.public.send': [[200, SENT]] });
    const s = await open();
    await ionValue(s.inDoc('chat-start-name'), 'Carmen', 'ionInput');
    await ionValue(s.inDoc('chat-start-email'), 'carmen@example.com', 'ionInput');
    await pressEnter(s.inDoc('chat-start'));
    s.inDoc('support-chat-input')?.dispatchEvent(new CustomEvent('ionInput', { detail: { value: 'Hola' } }));
    await settle();
    await click(s.inDoc('support-chat-send'));
    await settle();
    expect(posted[1]).toMatchObject({ op: 'chat.public.send', body: { key: '', name: 'Carmen', email: 'carmen@example.com', text: 'Hola' } });
    expect(localStorage.getItem('chat.key.salon-aurora')).toBe(KEY);
    expect(s.wrapper.findAll('[data-testid="support-chat-message"]')).toHaveLength(1);
  });

  it('says a closed chat, without a way to write, and leads to the published website', async () => {
    door({ 'chat.public.page': [[200, { ...PAGE, open: false }]] });
    const s = await open();
    expect(s.find('chat-door-closed').text()).toContain('Salón Aurora\'s chat is not available');
    expect((s.inDoc('chat-door-to-website') as HTMLElement & { href?: string }).href).toBe('/');
    expect(s.find('chat-door-to-website').text()).toBe('Go to the website');
    expect([s.find('chat-start').exists(), s.find('support-chat').exists()]).toEqual([false, false]);
  });

  it('leads nowhere when the business has no website, nor reads a kept conversation', async () => {
    localStorage.setItem('chat.key.salon-aurora', KEY);
    door({ 'chat.public.page': [[200, { ...PAGE, open: false, website_url: '' }]] });
    const s = await open();
    expect(s.find('chat-door-closed').exists()).toBe(true);
    expect(s.find('chat-door-to-website').exists()).toBe(false);
    expect(posted.map(({ op }) => op)).toEqual(['chat.public.page']);
  });

  it('says why the chat did not load, and loads it again on «Try again»', async () => {
    door({ 'chat.public.page': [[503, { error: { code: 'base.hub_busy', message: 'The business is busy.' } }], [200, PAGE]] });
    const s = await open();
    expect(s.find('chat-door-error').text()).toContain('The chat could not be loaded');
    expect(s.find('chat-door-error').text()).toContain('The business is busy.');
    await click(s.inDoc('chat-door-retry'));
    await settle();
    expect(s.find('chat-door-error').exists()).toBe(false);
    expect(s.find('chat-start').exists()).toBe(true);
  });

  it('speaks Spanish, and names a business without a name', async () => {
    door({ 'chat.public.page': [[200, { ...PAGE, business_name: '', open: false }]] });
    const s = await open('es');
    expect(s.find('chat-door-closed').text()).toContain('El chat de este negocio no está disponible');
    expect(s.find('chat-door-to-website').text()).toBe('Ir a la web');
  });
});
