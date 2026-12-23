// The inbox's list as its address says it (EMAIL_INBOX-F09, F11): the account, the view and the order chosen stay in the
// address, so a reload or a link shows the list as it was left, without a step more in the history.
import { describe, expect, it, vi } from 'vitest';

import { account, conversationPage, flush, mountInbox } from '../__tests__/mount-inbox';
import AccountColumn from '../components/AccountColumn.vue';
import ConversationTable from '../components/ConversationTable.vue';
import DraftsTable from '../components/DraftsTable.vue';
import ViewSwitch from '../components/ViewSwitch.vue';
import InboxPage from './InboxPage.vue';

const LIST = 'email_inbox.conversation.list';
const ACCOUNTS = 'email_inbox.account.list';
const INBOX = '/email_inbox/inbox';
const TWO = { rows: [account(), account({ id: 'a2', address: 'info@salon.example' })] };

async function inboxAt(path = INBOX) {
  const m = await mountInbox(InboxPage, { path, api: () => Response.json({ accounts: 1 }) });
  await m.live();
  await m.result(ACCOUNTS, TWO);
  const column = () => m.wrapper.findComponent(AccountColumn);
  return { ...m, column, address: () => m.router.currentRoute.value.fullPath };
}

describe('InboxPage: the list’s choices in its address', () => {
  it('writes the account, the view and the order chosen, and nothing for what the list begins with', async () => {
    const m = await inboxAt(`${INBOX}?status=open`);
    const pushed = vi.spyOn(m.router, 'push');
    m.column().vm.$emit('update:selected', 'a2');
    await flush();
    m.wrapper.findComponent(ViewSwitch).vm.$emit('update:view', 'other');
    await flush();
    m.wrapper.findComponent(ConversationTable).vm.$emit('update:order', 'oldest');
    await flush();
    expect(m.router.currentRoute.value.query).toEqual({ status: 'open', account: 'a2', view: 'other', order: 'oldest' });
    m.column().vm.$emit('update:selected', '');
    await flush();
    m.wrapper.findComponent(ViewSwitch).vm.$emit('update:view', 'important');
    await flush();
    m.wrapper.findComponent(ConversationTable).vm.$emit('update:order', 'newest');
    await flush();
    expect(m.address()).toBe(`${INBOX}?status=open`);
    expect(pushed).not.toHaveBeenCalled();
  });

  it('opens the list as its address says', async () => {
    const m = await inboxAt(`${INBOX}?account=a2&view=other&order=oldest`);
    await m.result(LIST, conversationPage([]));
    expect(m.params(LIST)).toEqual([{ account_id: 'a2', view: 'other', order: 'oldest', limit: 50, offset: 0 }]);
    expect(m.column().props('selected')).toBe('a2');
    expect(m.wrapper.findComponent(ViewSwitch).props('view')).toBe('other');
    expect(m.wrapper.findComponent(ConversationTable).props('order')).toBe('oldest');
  });

  it('an address with an account that is not the person’s, or with values it does not offer, shows the list it begins with', async () => {
    const m = await inboxAt(`${INBOX}?account=a9&view=spam&order=subject`);
    await m.reopen();
    expect(m.column().props('selected')).toBe('');
    expect(m.params(LIST)).toEqual([{ view: 'important', order: 'newest', limit: 50, offset: 0 }]);
  });

  it('an account picked from «Drafts» shows its conversations: the address leaves the folder in the same step', async () => {
    const m = await inboxAt(`${INBOX}?folder=drafts`);
    expect(m.wrapper.findComponent(DraftsTable).exists()).toBe(true);
    await m.find('email-inbox-account-a2').trigger('click');
    await flush();
    expect(m.address()).toBe(`${INBOX}?account=a2`);
    expect(m.wrapper.findComponent(DraftsTable).exists()).toBe(false);
    expect(m.column().props('selected')).toBe('a2');
  });

  it('losing the account chosen keeps «Drafts» open', async () => {
    const m = await inboxAt(`${INBOX}?folder=drafts&account=a2`);
    await m.result(ACCOUNTS, { rows: [account()] }, {}, 2);
    expect(m.wrapper.findComponent(DraftsTable).exists()).toBe(true);
    expect(m.column().props('selected')).toBe('');
  });
});
