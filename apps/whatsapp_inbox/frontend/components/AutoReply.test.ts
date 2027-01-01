// Settings → «Automatic answers» (WHATSAPP_INBOX-F14 to F17): the agent answers the customers, or people do; with how its
// bookings confirm and why it cannot answer now.
import type { SessionMe } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { errorFrame, flush, type MountOptions, mountInbox, OWNER, settle } from '../__tests__/mount-inbox';
import AutoReply from './AutoReply.vue';

const SETTINGS = 'whatsapp_inbox.settings.get';
const TOGGLE = 'whatsapp-inbox-autoreply-on';
const on = (...labels: string[]): SessionMe => ({
  ...OWNER,
  apps: labels.map((label) => ({ label, state: 'on' as const })),
});

async function mount(answers: boolean, options: MountOptions = {}) {
  const page = await mountInbox(AutoReply, { session: on('appointment', 'reservation', 'flow'), ...options });
  await page.live();
  await page.result(SETTINGS, { sign_messages: false, auto_reply: answers });
  return page;
}

describe('AutoReply', () => {
  it('turns the answers off at once', async () => {
    const page = await mount(true);
    const toggle = page.find(TOGGLE);
    expect(toggle.text()).toBe('The agent answers your customers');
    expect((toggle.element as HTMLElement & { checked?: boolean }).checked).toBe(true);
    toggle.element.dispatchEvent(new CustomEvent('ionChange', { detail: { checked: false } }));
    await settle();
    const saved = page.sent().filter((call) => call.method === 'POST');
    expect(saved.map((call) => call.body)).toEqual([{ auto_reply: false }]);
    expect(page.find('whatsapp-inbox-autoreply-appointments-confirm').exists()).toBe(false);
  });

  it('on, asks how the bookings of each app that is on confirm', async () => {
    const page = await mount(true, { session: on('reservation') });
    expect(page.find('whatsapp-inbox-autoreply-tables-confirm').exists()).toBe(true);
    expect(page.find('whatsapp-inbox-autoreply-appointments-confirm').exists()).toBe(false);
  });

  it('off, says nothing of the agent it does not use', async () => {
    const page = await mount(false, { locale: 'es' });
    expect(page.find('whatsapp-inbox-autoreply-title').text()).toBe('Respuestas automáticas');
    expect(page.find('whatsapp-inbox-no-agent').exists()).toBe(false);
    expect(page.find('whatsapp-inbox-autoreply-tables-confirm').exists()).toBe(false);
  });

  it('says it is loading, and why when it does not come', async () => {
    const page = await mountInbox(AutoReply, { session: on() });
    await page.live();
    expect(page.find('whatsapp-inbox-autoreply-loading').exists()).toBe(true);
    page.net.lastStream().push(errorFrame(page.subId(SETTINGS), 'internal_error'));
    await flush();
    expect(page.find('whatsapp-inbox-autoreply-error').text()).toContain('Could not load whether the agent answers.');
  });
});
