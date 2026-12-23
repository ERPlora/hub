// Email inbox › Inbox with no account to show («Bandeja de entrada», EMAIL_INBOX-F09): none connected yet (connect the
// first), or none the person has access to, for whoever configures and for anybody else alike; a link to a conversation
// out of reach says so on the whole page, and closing it leaves why there is none.
import { describe, expect, it } from 'vitest';

import { EMPLOYEE, flush, mountInbox, type MountOptions } from '../__tests__/mount-inbox';
import ComposePane from '../components/ComposePane.vue';
import ConnectAccountModal from '../components/ConnectAccountModal.vue';
import ConversationPane from '../components/ConversationPane.vue';
import ConversationTable from '../components/ConversationTable.vue';
import InboxEmpty from '../components/InboxEmpty.vue';
import InboxLayout from '../components/InboxLayout.vue';
import InboxPage from './InboxPage.vue';

const ACCOUNTS = 'email_inbox.account.list';

async function setup(options: MountOptions = {}) {
  const m = await mountInbox(InboxPage, { api: () => Response.json({ accounts: 1 }), ...options });
  await m.live();
  await m.result('base.business.get', { timezone: 'Europe/Madrid' });
  return m;
}

describe('InboxPage with no account to show', () => {
  it('says there is no account yet, and connects the first one', async () => {
    const m = await setup();
    await m.result(ACCOUNTS, { rows: [], any_connected: false });
    expect(m.wrapper.findComponent(InboxEmpty).props('reason')).toBe('none');
    expect(m.wrapper.findComponent(ConversationTable).exists()).toBe(false);
    m.wrapper.findComponent(InboxEmpty).vm.$emit('connect');
    await flush();
    expect(m.wrapper.findComponent(ConnectAccountModal).props('isOpen')).toBe(true);
  });

  it.each([
    ['whoever configures', undefined],
    ['an employee', EMPLOYEE],
  ])('says %s has no access to the accounts connected, from the inbox’s own list', async (_who, session) => {
    const m = await setup({ session });
    await m.result(ACCOUNTS, { rows: [], any_connected: true });
    await m.reopen();
    expect(m.params(ACCOUNTS)).toEqual([{}]);
    expect(m.wrapper.findComponent(InboxEmpty).props('reason')).toBe('no_access');
  });

  it('opens a link to a conversation out of reach on the whole page, and closes it to why there is none', async () => {
    const m = await setup({ session: EMPLOYEE, path: '/email_inbox/inbox?conversation=c7' });
    await m.result(ACCOUNTS, { rows: [], any_connected: true });
    expect(m.wrapper.findComponent(InboxEmpty).exists()).toBe(false);
    expect(m.wrapper.findComponent(InboxLayout).props()).toMatchObject({ open: true, alone: true });
    expect(m.wrapper.findComponent(ConversationPane).props('conversationId')).toBe('c7');
    m.wrapper.findComponent(ConversationPane).vm.$emit('close');
    await flush();
    expect(m.router.currentRoute.value.query.conversation).toBeUndefined();
    expect(m.wrapper.findComponent(InboxEmpty).props('reason')).toBe('no_access');
  });

  it('keeps the new email for whoever sees an account: with none, why there is none', async () => {
    const m = await setup({ path: '/email_inbox/inbox?compose=new' });
    await m.result(ACCOUNTS, { rows: [], any_connected: true });
    expect(m.wrapper.findComponent(ComposePane).exists()).toBe(false);
    expect(m.wrapper.findComponent(InboxEmpty).props('reason')).toBe('no_access');
  });
});
