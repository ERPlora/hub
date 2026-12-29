// «Your messages» of Settings (WHATSAPP_INBOX-F40): the switch that signs each message with the name of whoever writes it,
// read live and saved at once. A failed save says so and puts it back.
import { describe, expect, it } from 'vitest';

import { ADMIN, errorFrame, flush, type MountOptions, mountInbox, settle } from '../__tests__/mount-inbox';
import MessageSettings from './MessageSettings.vue';

const SETTINGS = 'whatsapp_inbox.settings.get';
const TOGGLE = 'whatsapp-inbox-settings-sign';
const SAVE_ERROR = 'whatsapp-inbox-settings-sign-error';

async function mount(options: MountOptions = {}) {
  const page = await mountInbox(MessageSettings, { session: ADMIN, ...options });
  await page.live();
  return page;
}
type Page = Awaited<ReturnType<typeof mount>>;

const checked = (page: Page) => (page.find(TOGGLE).element as HTMLElement & { checked?: boolean }).checked;

async function flip(page: Page, on: boolean) {
  const toggle = page.find(TOGGLE).element as HTMLElement & { checked?: boolean };
  toggle.checked = on;
  toggle.dispatchEvent(new CustomEvent('ionChange', { detail: { checked: on } }));
  await settle();
}

const posted = (page: Page) =>
  page.sent().filter((call) => call.method === 'POST').map((call) => `${call.path} ${JSON.stringify(call.body)}`);

const failing = () => Response.json({ error: { code: 'internal_error', message: 'x' } }, { status: 500 });

describe('MessageSettings', () => {
  it('shows whether the messages are signed and saves the change at once', async () => {
    const page = await mount({ api: () => Response.json({ sign_messages: true }) });
    await page.result(SETTINGS, { sign_messages: false });
    expect(checked(page)).toBe(false);
    expect(page.find(TOGGLE).text()).toBe('Sign messages with the name of whoever writes them');
    await flip(page, true);
    expect(posted(page)).toEqual(['/api/whatsapp_inbox/settings {"sign_messages":true}']);
    expect(checked(page)).toBe(true);
    expect(page.find(SAVE_ERROR).exists()).toBe(false);
  });

  it('follows a change made on another device', async () => {
    const page = await mount();
    await page.result(SETTINGS, { sign_messages: false });
    await page.result(SETTINGS, { sign_messages: true }, {}, 2);
    expect(checked(page)).toBe(true);
    expect(posted(page)).toEqual([]);
  });

  it('says in Spanish that it could not save and goes back to how it was', async () => {
    const page = await mount({ api: failing, locale: 'es' });
    await page.result(SETTINGS, { sign_messages: false });
    expect(page.find(TOGGLE).text()).toBe('Firmar los mensajes con el nombre de quien escribe');
    await flip(page, true);
    expect(page.find(SAVE_ERROR).text()).toBe('No se pudo guardar el ajuste. Inténtalo otra vez.');
    expect(checked(page)).toBe(false);
  });

  it('says it is loading before the setting comes', async () => {
    const page = await mount();
    expect(page.find('whatsapp-inbox-settings-sign-loading').exists()).toBe(true);
    expect(page.find(TOGGLE).exists()).toBe(false);
  });

  it('says why when the setting does not come', async () => {
    const page = await mount();
    page.net.lastStream().push(errorFrame(page.subId(SETTINGS), 'internal_error'));
    await flush();
    expect(page.find('whatsapp-inbox-settings-sign-load-error').text()).toContain('Could not load the setting.');
    expect(page.find('whatsapp-inbox-settings-sign-loading').exists()).toBe(false);
  });
});
