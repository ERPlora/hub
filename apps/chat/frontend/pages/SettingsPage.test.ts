// Chat → Settings (CHAT-F01 to F05, F13): the chat's account among those connected in the Email inbox, the chat page's
// state with its link and QR, and whether the website shows the chat's button, live. «Save» sends only what was touched,
// the account by its address. Without any account in the inbox, only the first card, with the way to connect one.
import type { SessionMe } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import ConnectAccountModal from '../../../email_inbox/frontend/components/ConnectAccountModal.vue';
import type { AccountOut } from '../../../email_inbox/frontend/operations/accounts';
import { business, click, errorFrame, flush, ionChecked, ionValue, mountChat, OWNER } from '../__tests__/mount-chat';
import type { SettingsOut } from '../operations';
import SettingsPage from './SettingsPage.vue';

const OP = 'chat.settings.get';
const ACCOUNTS = 'email_inbox.account.list';
const CITAS = 'citas@salonaurora.example';
const INFO = 'info@salonaurora.example';
const PAGE_URL = 'http://salon-aurora.localhost/p/salon-aurora/chat';
const OPEN: SettingsOut = { account_id: 'a1', account_address: CITAS, open: true, page_url: PAGE_URL, website_button: true };
const CLOSED: SettingsOut = { ...OPEN, account_id: null, account_address: '', open: false };
const GONE = { error: { code: 'chat.account_gone', message: 'That account is no longer connected in the Email inbox.' } };

const account = (address: string) => ({ id: address, address, status: 'connected' }) as AccountOut;

type Control = HTMLElement & { checked?: boolean; disabled?: boolean; value?: unknown };

async function setup(options: { locale?: 'en' | 'es'; session?: SessionMe } = {}) {
  const m = await mountChat(SettingsPage, { business: business({ name: 'Salón Aurora' }), ...options });
  await m.live();
  const field = (name: string) => m.inDoc(`chat-${name}`) as Control | null;
  async function show(settings: SettingsOut, addresses: string[] = [CITAS, INFO], frame = 1) {
    await m.result(OP, settings, {}, frame);
    await m.result(ACCOUNTS, { rows: addresses.map(account) }, { settings: true }, frame);
  }
  return { ...m, field, show };
}

describe('SettingsPage', () => {
  it('says it is loading until the settings and the inbox’s accounts come', async () => {
    const s = await setup();
    expect(s.field('settings-loading')?.textContent).toContain('Loading the settings…');
    expect(s.params(ACCOUNTS)).toEqual([{ settings: true }]);
    await s.result(OP, OPEN);
    expect(s.field('settings-loading')).not.toBeNull();
  });

  it('paints the three cards: the chat’s account, its open page with link and QR, and the website’s button', async () => {
    const s = await setup();
    await s.show(OPEN);
    expect(s.field('account-group')?.value).toBe(CITAS);
    expect(s.field('page-status')?.textContent?.trim()).toBe('Open');
    expect(s.field('page-url')?.textContent).toBe(PAGE_URL);
    expect(s.field('website-toggle')?.textContent?.trim()).toBe('Chat button on the website');
    expect(s.field('website-toggle')?.checked).toBe(true);
    expect(s.field('website-state')?.textContent?.trim()).toBe('Visible');
    expect(s.field('settings-save')?.disabled).toBe(true);
  });

  it('saves another account, by its address, and says so', async () => {
    const s = await setup();
    await s.show(OPEN);
    s.answer(200, { ...OPEN, account_id: 'a2', account_address: INFO });
    await ionValue(s.field('account-group'), INFO);
    expect(s.field('settings-save')?.disabled).toBe(false);
    await click(s.field('settings-save'));
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/chat/settings/update', query: {}, body: { account: INFO } }]);
    expect(s.field('settings-saved')?.textContent).toContain('Settings saved.');
  });

  it('hides the website’s button, saying it under the switch', async () => {
    const s = await setup();
    await s.show(OPEN);
    s.answer(200, { ...OPEN, website_button: false });
    await ionChecked(s.field('website-toggle'), false);
    expect(s.field('website-state')?.textContent?.trim()).toBe('Hidden');
    await click(s.field('settings-save'));
    expect(s.sent().at(-1)?.body).toEqual({ website_button: false });
  });

  it('says above «Save» why an account could not be saved, and keeps the choice', async () => {
    const s = await setup();
    await s.show(OPEN);
    s.answer(409, GONE);
    await ionValue(s.field('account-group'), INFO);
    await click(s.field('settings-save'));
    expect(s.field('settings-save-error')?.textContent).toContain(GONE.error.message);
    expect(s.field('account-group')?.value).toBe(INFO);
  });

  it('says a closed page, without a link or a QR, until an account is saved', async () => {
    const s = await setup();
    await s.show(CLOSED);
    expect(s.field('account-group')?.value).toBe('');
    expect(s.field('page-status')?.textContent?.trim()).toBe('Closed');
    expect(s.field('page-url')).toBeNull();
  });

  it('without any account in the inbox, shows only the first card, and connecting one picks it', async () => {
    const s = await setup();
    await s.show(CLOSED, []);
    expect(s.field('account-empty')?.textContent).toContain('There is no account in the Email inbox');
    expect([s.field('page-card'), s.field('website'), s.field('settings-save')]).toEqual([null, null, null]);
    const modal = s.wrapper.findComponent(ConnectAccountModal);
    expect(modal.props('isOpen')).toBe(false);
    await click(s.field('account-connect'));
    expect(modal.props('isOpen')).toBe(true);
    modal.vm.$emit('connected', { id: 'a2', address: INFO });
    await s.result(ACCOUNTS, { rows: [account(INFO)] }, { settings: true }, 2);
    expect(s.field('account-group')?.value).toBe(INFO);
    expect(s.field('settings-save')?.disabled).toBe(false);
    modal.vm.$emit('close');
    await flush();
    expect(modal.props('isOpen')).toBe(false);
  });

  it('says when the settings could not be loaded, with «Try again»', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(OP), 'boom'));
    await flush();
    expect(s.field('settings-load-error')?.textContent).toContain('The settings could not be loaded');
    expect(s.field('settings-loading')).toBeNull();
    const streams = s.net.streams.length;
    await click(s.field('settings-retry'));
    await s.reopen();
    expect(s.net.streams.length).toBeGreaterThan(streams);
  });

  it('says when the app is off in this business, or the person may not see its settings', async () => {
    const off = await setup();
    off.net.lastStream().push(errorFrame(off.subId(OP), 'app_inactive'));
    await flush();
    expect(off.field('settings-inactive')?.textContent).toContain('This app is not active in this business');
    const denied = await setup({ session: OWNER });
    denied.net.lastStream().push(errorFrame(denied.subId(ACCOUNTS, { settings: true }), 'permission_denied'));
    await flush();
    expect(denied.field('settings-forbidden')?.textContent).toContain('You do not have permission');
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show(OPEN);
    expect(s.find('chat-account').find('h2').text()).toBe('Cuenta del chat');
    expect(s.field('page-status')?.textContent?.trim()).toBe('Abierta');
    expect(s.field('website-toggle')?.textContent?.trim()).toBe('Botón del chat en la web');
    expect(s.field('settings-save')?.textContent?.trim()).toBe('Guardar');
  });
});
