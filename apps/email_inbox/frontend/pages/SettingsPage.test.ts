// Email inbox › Settings (EMAIL_INBOX-F01–F04): «Email accounts», only for owner and administrator; anybody else reads
// «You do not have permission» and nothing of the accounts is asked.
import { describe, expect, it } from 'vitest';

import { EMPLOYEE, itPaintsTheTabsItsSessionOpens, mountInbox } from '../__tests__/mount-inbox';
import AccountSettings from '../components/AccountSettings.vue';
import SettingsPage from './SettingsPage.vue';
import source from './SettingsPage.vue?raw';

describe('SettingsPage', () => {
  itPaintsTheTabsItsSessionOpens(() => mountInbox(SettingsPage, { path: '/email_inbox/settings' }), [
    ['inbox', 'Inbox'],
    ['settings', 'Settings'],
  ]);

  it('shows the accounts to whoever configures', async () => {
    const { wrapper } = await mountInbox(SettingsPage, { path: '/email_inbox/settings' });
    expect(wrapper.findComponent(AccountSettings).exists()).toBe(true);
  });

  it('says «You do not have permission» to anybody else, and asks nothing', async () => {
    const m = await mountInbox(SettingsPage, { path: '/email_inbox/settings', session: EMPLOYEE });
    expect(m.wrapper.findComponent(AccountSettings).exists()).toBe(false);
    expect(m.find('email-inbox-settings-forbidden').text()).toContain('You do not have permission');
  });

  it('keeps its looks in its components: no style of its own', () => {
    expect(source).not.toMatch(/<style|style="/);
  });
});
