// The chat page's light bundle on the page base's public door serves (`frontend/chat-page.ts`): it reads the SDK's config
// and the door's block from the page's HTML, admits only Google's scripts while reCAPTCHA checks its messages (Trusted
// Types), and mounts the page on its `<main data-ep-page>` in the page's language, with the link of its address and
// whether it is the frame of the website's window.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { App } from 'vue';

import { memoryStorage } from '../../../../base/frontend/__tests__/mount-base';
import { settle } from '../__tests__/mount-page';
import { mountChatPage } from './mount';

const trusted = vi.hoisted(() => vi.fn<(win: Window, dev: boolean, origins: readonly string[]) => boolean>(() => true));
vi.mock('../lib/ui-parts', async (original) => ({ ...(await original<object>()), installTrustedTypesPolicy: trusted }));

const PAGE = { business_name: 'Salón Aurora', logo_url: '', privacy_policy_url: '/p', open: true, website_button: true, website_url: '' };

/** The page's HTML as base's public door serves it, with the door's block `door`. */
function served(door: Record<string, unknown>, lang = 'es'): void {
  document.head.innerHTML = `
    <script id="spa-config" type="application/json">{"csrfCookieName": "csrftoken", "lang": "${lang}"}</script>
    <script id="public-door" type="application/json">${JSON.stringify(door)}</script>`;
  document.body.innerHTML = '<main data-ep-page></main>';
}

function answering() {
  const asked: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      asked.push(url);
      return Response.json(PAGE);
    }),
  );
  return asked;
}

let mounted: (App | null)[] = [];
const mount = () => mounted.push(mountChatPage());

beforeEach(() => {
  vi.stubGlobal('localStorage', memoryStorage());
});

afterEach(() => {
  for (const app of mounted) app?.unmount();
  mounted = [];
  vi.unstubAllGlobals();
  trusted.mockClear();
  document.head.innerHTML = '';
  document.body.innerHTML = '';
});

describe('mountChatPage', () => {
  it('mounts the page on its main, in the page’s language, calling the door of the business its HTML names', async () => {
    const asked = answering();
    served({ slug: 'salon-aurora', currency: 'EUR', currency_decimals: 2 });
    mount();
    await settle();
    expect(asked).toEqual(['/p/salon-aurora/api/chat.public.page']);
    const main = document.querySelector('[data-ep-page]') as HTMLElement;
    expect(main.querySelector('[data-testid="chat-door-business-name"]')?.textContent?.trim()).toBe('Salón Aurora');
    expect(main.querySelector('[data-testid="chat-door-title"]')?.textContent?.trim()).toBe('Chat');
    expect(main.querySelector('[data-testid="chat-start"] label')?.textContent).toBe('Correo electrónico');
  });

  it('admits Google’s scripts only while reCAPTCHA checks the page’s messages', () => {
    answering();
    served({ slug: 'a', currency: 'EUR', currency_decimals: 2 });
    mount();
    expect(trusted).toHaveBeenLastCalledWith(window, expect.any(Boolean), []);
    const recaptcha = { site_key: 'k', actions: { 'chat.public.send': 'chat_public_send' } };
    served({ slug: 'a', currency: 'EUR', currency_decimals: 2, recaptcha });
    mount();
    expect(trusted.mock.lastCall?.[2]).toEqual(expect.arrayContaining(['https://www.google.com/recaptcha/']));
  });

  it('does nothing on a page without its main', () => {
    served({ slug: 'a', currency: 'EUR', currency_decimals: 2 });
    document.body.innerHTML = '';
    expect(mountChatPage()).toBeNull();
    expect(trusted).not.toHaveBeenCalled();
  });
});
