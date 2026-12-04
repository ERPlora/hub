// The inbox without an account to show (the WORKBOOK's «Bandeja de entrada»): with no account connected, «There is no
// email account yet.» with «Connect an account» for whoever configures, or what to ask for to anybody else; with
// accounts connected but none the person sees, «You have no access to any email account.» with «Go to Settings» for
// whoever configures.
import { describe, expect, it } from 'vitest';

import { click, EMPLOYEE, mountInbox } from '../__tests__/mount-inbox';
import InboxEmpty from './InboxEmpty.vue';

describe('InboxEmpty', () => {
  it('offers to connect the first account to whoever configures', async () => {
    const { find, wrapper } = await mountInbox(InboxEmpty, { props: { reason: 'none' } });
    expect(find('email-inbox-no-accounts').text()).toContain('There is no email account yet.');
    await click(find('email-inbox-connect-first').element);
    expect(wrapper.emitted('connect')).toHaveLength(1);
  });

  it('tells anybody else whom to ask', async () => {
    const { find } = await mountInbox(InboxEmpty, { props: { reason: 'none' }, session: EMPLOYEE });
    expect(find('email-inbox-no-accounts').text()).toContain('Ask whoever manages the business to connect an account and give you access.');
    expect(find('email-inbox-connect-first').exists()).toBe(false);
  });

  it('says the person sees no account, with «Go to Settings» for whoever configures', async () => {
    const { find, router } = await mountInbox(InboxEmpty, { props: { reason: 'no_access' } });
    expect(find('email-inbox-no-access').text()).toContain('You have no access to any email account.');
    await click(find('email-inbox-no-access-settings').element);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(router.currentRoute.value.path).toBe('/email_inbox/settings');
  });
});
