// Chat → Settings (CHAT-F01, F04, F05, F13): whether the chat page is open to customers, with its link and QR, and
// whether the website shows the chat's button, live. «Save» sends only what was touched. Its tab bar reaches the
// conversations.
import type { SessionMe } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import {
  click,
  errorFrame,
  flush,
  ionChecked,
  itPaintsTheTabsItsSessionOpens,
  mountChat,
  OWNER,
} from '../__tests__/mount-chat';
import type { SettingsOut } from '../../../../frontend/generated/operation-types/chat';
import { itReleasesOnLeave } from '../../../../base/frontend/__tests__/page-view';
import SettingsPage from './SettingsPage.vue';

const OP = 'chat.settings.get';
const PAGE_URL = 'http://salon-aurora.localhost/chat';
const OPEN: SettingsOut = { open: true, page_url: PAGE_URL, website_button: true };
const CLOSED: SettingsOut = { ...OPEN, open: false };
const REFUSED = { error: { code: 'permission_denied', message: 'You do not have permission.' } };

type Control = HTMLElement & { checked?: boolean; disabled?: boolean; value?: unknown };

async function setup(options: { locale?: 'en' | 'es'; session?: SessionMe } = {}) {
  const m = await mountChat(SettingsPage, options);
  await m.live();
  const field = (name: string) => m.inDoc(`chat-${name}`) as Control | null;
  const show = (settings: SettingsOut, frame = 1) => m.result(OP, settings, {}, frame);
  return { ...m, field, show };
}

describe('SettingsPage', () => {
  it('says it is loading until the settings come', async () => {
    const s = await setup();
    expect(s.field('settings-loading')?.textContent).toContain('Loading the settings…');
    await s.show(OPEN);
    expect(s.field('settings-loading')).toBeNull();
  });

  it('paints the open page with its link and QR, and the website’s button', async () => {
    const s = await setup();
    await s.show(OPEN);
    expect(s.field('page-toggle')?.checked).toBe(true);
    expect(s.field('page-status')?.textContent?.trim()).toBe('Open');
    expect(s.field('page-url')?.textContent).toBe(PAGE_URL);
    expect(s.field('page-qr')?.getAttribute('aria-label')).toBe('QR code of the chat page');
    expect(s.field('website-toggle')?.textContent?.trim()).toBe('Chat button on the website');
    expect(s.field('website-toggle')?.checked).toBe(true);
    expect(s.field('website-state')?.textContent?.trim()).toBe('Visible');
    expect(s.field('settings-save')?.disabled).toBe(true);
  });

  it('closes the chat to customers, and says so', async () => {
    const s = await setup();
    await s.show(OPEN);
    s.answer(200, CLOSED);
    await ionChecked(s.field('page-toggle'), false);
    expect(s.field('page-status')?.textContent?.trim()).toBe('Closed');
    expect(s.field('settings-save')?.disabled).toBe(false);
    await click(s.field('settings-save'));
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/chat/settings/update', query: {}, body: { open: false } }]);
    expect(s.field('settings-saved')?.textContent).toContain('Settings saved.');
  });

  it('shows the website’s button, hidden as it starts, saying it under the switch', async () => {
    const s = await setup();
    await s.show({ ...OPEN, website_button: false });
    expect([s.field('website-toggle')?.checked, s.field('website-state')?.textContent?.trim()]).toEqual([false, 'Hidden']);
    s.answer(200, OPEN);
    await ionChecked(s.field('website-toggle'), true);
    expect(s.field('website-state')?.textContent?.trim()).toBe('Visible');
    await click(s.field('settings-save'));
    expect(s.sent().at(-1)?.body).toEqual({ website_button: true });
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

  it('says above «Save» why the settings could not be saved, and keeps the change', async () => {
    const s = await setup();
    await s.show(OPEN);
    s.answer(403, REFUSED);
    await ionChecked(s.field('page-toggle'), false);
    await click(s.field('settings-save'));
    expect(s.field('settings-save-error')?.textContent).toContain(REFUSED.error.message);
    expect(s.field('page-toggle')?.checked).toBe(false);
  });

  it('opens a closed chat again', async () => {
    const s = await setup();
    await s.show(CLOSED);
    expect(s.field('page-status')?.textContent?.trim()).toBe('Closed');
    s.answer(200, OPEN);
    await ionChecked(s.field('page-toggle'), true);
    await click(s.field('settings-save'));
    expect(s.sent().at(-1)?.body).toEqual({ open: true });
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
    denied.net.lastStream().push(errorFrame(denied.subId(OP), 'permission_denied'));
    await flush();
    expect(denied.field('settings-forbidden')?.textContent).toContain('You do not have permission');
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show(OPEN);
    expect(s.find('chat-page-card').find('h2').text()).toBe('Página del chat');
    expect(s.field('page-status')?.textContent?.trim()).toBe('Abierta');
    expect(s.field('website-toggle')?.textContent?.trim()).toBe('Botón del chat en la web');
    expect(s.field('settings-save')?.textContent?.trim()).toBe('Guardar');
  });
});

describe('SettingsPage: its tab bar', () => {
  itPaintsTheTabsItsSessionOpens(
    () => setup(),
    [
      ['conversations', 'Conversations'],
      ['settings', 'Settings'],
    ],
  );
});

describe('SettingsPage (CHAT-F01, BASE-F05): left with a change discarded', () => {
  itReleasesOnLeave(async () => {
    const s = await setup();
    await s.show(OPEN);
    return { ...s, change: () => ionChecked(s.field('page-toggle'), false), shown: () => s.field('page-toggle')?.checked };
  });
});
