// The body of «Channel settings» (WHATSAPP_INBOX-F01, F02, F27): mounted by SettingsPage only for
// whoever configures, so nobody else subscribes to the channel or the templates. Its whole behaviour is
// pinned in pages/SettingsPage.test.ts; here, that it follows both and paints the number and the templates.
import { describe, expect, it } from 'vitest';

import { flush, mountInbox } from '../__tests__/mount-inbox';
import ChannelSettings from './ChannelSettings.vue';

describe('ChannelSettings', () => {
  it('follows the channel and the templates, and paints the number and the templates, with no month of a plan', async () => {
    const m = await mountInbox(ChannelSettings, { path: '/whatsapp_inbox/settings' });
    await m.live();
    expect(m.params('whatsapp_inbox.channel.get')).toEqual([{}]);
    expect(m.params('whatsapp_inbox.template.list')).toEqual([{ sort: 'name', dir: 'asc', limit: 50, offset: 0 }]);
    await m.result('whatsapp_inbox.channel.get', {
      status: 'not_connected',
      phone_number: '',
      display_name: '',
      synced_at: null,
      manage_url: 'http://localhost:8001',
    });
    expect(m.find('whatsapp-inbox-settings-number').text()).toContain('Not connected');
    expect(m.find('whatsapp-inbox-settings-month').exists()).toBe(false);
    await m.result('whatsapp_inbox.settings.get', { sign_messages: true });
    expect(m.find('whatsapp-inbox-settings-messages').text()).toContain('Sign messages with the name of whoever writes them');
    expect(m.find('whatsapp-inbox-templates-title').text()).toBe('Meta templates');
  });

  it('says the templates could not load, with Retry, when the server answers the live connection with an error', async () => {
    const m = await mountInbox(ChannelSettings, { path: '/whatsapp_inbox/settings' });
    m.net.refuseLive(() => new Response('Service unavailable', { status: 503 }));
    await m.clock.advance(150);
    await flush();
    expect(m.find('whatsapp-inbox-settings-error').exists()).toBe(true);
    expect(m.wrapper.find('[data-role="load-error"]').exists()).toBe(true);
    expect(m.find('whatsapp-inbox-templates-retry').exists()).toBe(true);
    expect(m.wrapper.find('.data-table__empty').exists()).toBe(false);
  });
});
