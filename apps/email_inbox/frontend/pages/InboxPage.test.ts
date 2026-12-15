// Email inbox › Inbox (EMAIL_INBOX-F05, F09, F11, F13; «Bandeja de entrada»): opening it asks to read the accounts now;
// the person's accounts beside the conversations of the chosen one (or all) and view, with their unread figures; a
// conversation opens in its window above the list, kept in the address; «Write an email» opens its window and the new
// conversation once sent; with no account, why and what to do; the app off or no permission, in place of the list.
import { describe, expect, it } from 'vitest';

import {
  account,
  conversation,
  conversationPage,
  EMPLOYEE,
  errorFrame,
  flush,
  itPaintsTheTabsItsSessionOpens,
  mountInbox,
  type MountOptions,
} from '../__tests__/mount-inbox';
import AccountColumn from '../components/AccountColumn.vue';
import ComposeModal from '../components/ComposeModal.vue';
import ConnectAccountModal from '../components/ConnectAccountModal.vue';
import ConversationTable from '../components/ConversationTable.vue';
import ConversationWindow from '../components/ConversationWindow.vue';
import FilterChips from '../components/FilterChips.vue';
import InboxEmpty from '../components/InboxEmpty.vue';
import ViewSwitch from '../components/ViewSwitch.vue';
import InboxPage from './InboxPage.vue';
import source from './InboxPage.vue?raw';

const LIST = 'email_inbox.conversation.list';
const ACCOUNTS = 'email_inbox.account.list';

async function setup(options: MountOptions = {}) {
  const m = await mountInbox(InboxPage, { api: () => Response.json({ accounts: 1 }), ...options });
  await m.live();
  await m.result('base.business.get', { timezone: 'Europe/Madrid' });
  return m;
}

describe('InboxPage', () => {
  itPaintsTheTabsItsSessionOpens(() => mountInbox(InboxPage), [
    ['inbox', 'Inbox'],
    ['settings', 'Settings'],
  ]);

  it('asks to read the person’s accounts now, as it opens', async () => {
    const m = await setup();
    await flush();
    expect(m.sent().map((call) => call.path)).toContain('/api/email_inbox/accounts/refresh');
  });

  it('puts the person’s accounts beside the conversations, with the unread figures of each view', async () => {
    const m = await setup();
    await m.result(ACCOUNTS, { rows: [account()] });
    await m.result(LIST, conversationPage([conversation()], { unread: [{ account_id: 'a1', important: 3, other: 1 }] }));
    expect(m.wrapper.findComponent(AccountColumn).props('accounts')).toEqual([account()]);
    expect(m.wrapper.findComponent(ViewSwitch).props()).toMatchObject({ view: 'important', important: 3, other: 1 });
    expect(m.wrapper.findComponent(ConversationTable).props()).toMatchObject({ total: 1, showAccount: true, zone: 'Europe/Madrid' });
  });

  it('follows the chosen account and view', async () => {
    const m = await setup();
    await m.result(ACCOUNTS, { rows: [account()] });
    m.wrapper.findComponent(AccountColumn).vm.$emit('update:selected', 'a1');
    m.wrapper.findComponent(ViewSwitch).vm.$emit('update:view', 'other');
    await m.reopen();
    expect(m.params(LIST)).toEqual([{ account_id: 'a1', view: 'other', order: 'newest', limit: 50, offset: 0 }]);
    expect(m.wrapper.findComponent(ConversationTable).props('showAccount')).toBe(false);
    expect(m.wrapper.findComponent(ConversationTable).props('query'), 'what «Download» reads: the list without its page').toEqual({
      account_id: 'a1',
      view: 'other',
      order: 'newest',
    });
  });

  it('narrows the list by the filters applied, each in its chip, and takes them off', async () => {
    const m = await setup();
    await m.result(ACCOUNTS, { rows: [account()] });
    m.wrapper.findComponent(ConversationTable).vm.$emit('filtersChange', { status: 'open', unread: 'true' });
    await m.reopen();
    expect(m.params(LIST)).toEqual([{ view: 'important', order: 'newest', status: 'open', unread: true, limit: 50, offset: 0 }]);
    expect(m.wrapper.findComponent(FilterChips).props('chips')).toEqual([
      { key: 'status', label: 'Status: Open' },
      { key: 'unread', label: 'Unread' },
    ]);
    m.wrapper.findComponent(FilterChips).vm.$emit('remove', 'status');
    await m.reopen();
    expect(m.params(LIST)).toEqual([{ view: 'important', order: 'newest', unread: true, limit: 50, offset: 0 }]);
    m.wrapper.findComponent(FilterChips).vm.$emit('clear');
    await flush();
    expect(m.wrapper.findComponent(ConversationTable).props('filters')).toEqual({});
  });

  it('opens filtered as its address says, the way the bell leads to «Assigned to: Me» waiting for a reply', async () => {
    const m = await setup({ path: '/email_inbox/inbox?assigned=me&awaiting_reply=true' });
    await m.result(ACCOUNTS, { rows: [account()] });
    await m.reopen();
    expect(m.params(LIST).at(-1)).toEqual({ view: 'important', order: 'newest', assigned: 'me', awaiting_reply: true, limit: 50, offset: 0 });
    expect(m.wrapper.findComponent(FilterChips).props('chips')).toEqual([
      { key: 'assigned', label: 'Assigned to: Me' },
      { key: 'awaiting_reply', label: 'Waiting for a reply' },
    ]);
  });

  it('opens with only the customers waiting for a reply, the way the bell leads to them', async () => {
    const m = await setup({ path: '/email_inbox/inbox?awaiting_reply=true' });
    await m.result(ACCOUNTS, { rows: [account()] });
    await m.reopen();
    expect(m.params(LIST).at(-1)).toEqual({ view: 'important', order: 'newest', awaiting_reply: true, limit: 50, offset: 0 });
    expect(m.wrapper.findComponent(FilterChips).props('chips')).toEqual([{ key: 'awaiting_reply', label: 'Waiting for a reply' }]);
  });

  it('goes back to «All» when the account chosen is no longer the person’s', async () => {
    const m = await setup();
    await m.result(ACCOUNTS, { rows: [account(), account({ id: 'a2' })] });
    m.wrapper.findComponent(AccountColumn).vm.$emit('update:selected', 'a2');
    await flush();
    await m.result(ACCOUNTS, { rows: [account()] }, {}, 2);
    expect(m.wrapper.findComponent(AccountColumn).props('selected')).toBe('');
  });

  it('opens a conversation in its window, kept in the address, and closes it', async () => {
    const m = await setup();
    await m.result(ACCOUNTS, { rows: [account()] });
    m.wrapper.findComponent(ConversationTable).vm.$emit('open', conversation());
    await flush();
    expect(m.router.currentRoute.value.query.conversation).toBe('c1');
    expect(m.wrapper.findComponent(ConversationWindow).props('conversationId')).toBe('c1');
    m.wrapper.findComponent(ConversationWindow).vm.$emit('close');
    await flush();
    expect(m.router.currentRoute.value.query.conversation).toBeUndefined();
    expect(m.wrapper.findComponent(ConversationWindow).exists()).toBe(false);
  });

  it('writes an email from the chosen account and opens its conversation once sent', async () => {
    const m = await setup();
    await m.result(ACCOUNTS, { rows: [account()] });
    m.wrapper.findComponent(ConversationTable).vm.$emit('compose');
    await flush();
    expect(m.wrapper.findComponent(ComposeModal).props()).toMatchObject({ open: true, accounts: [account()] });
    m.wrapper.findComponent(ComposeModal).vm.$emit('sent', 'c9');
    await flush();
    expect(m.router.currentRoute.value.query.conversation).toBe('c9');
  });

  it('says there is no account yet, and connects the first one', async () => {
    const m = await setup();
    await m.result(ACCOUNTS, { rows: [] });
    await m.reopen();
    await m.result(ACCOUNTS, { rows: [] }, { settings: true });
    expect(m.wrapper.findComponent(InboxEmpty).props('reason')).toBe('none');
    expect(m.wrapper.findComponent(ConversationTable).exists()).toBe(false);
    m.wrapper.findComponent(InboxEmpty).vm.$emit('connect');
    await flush();
    expect(m.wrapper.findComponent(ConnectAccountModal).props('isOpen')).toBe(true);
  });

  it('says whoever configures has no access to the accounts connected', async () => {
    const m = await setup();
    await m.result(ACCOUNTS, { rows: [] });
    await m.reopen();
    await m.result(ACCOUNTS, { rows: [account()] }, { settings: true });
    expect(m.wrapper.findComponent(InboxEmpty).props('reason')).toBe('no_access');
  });

  it('never asks Settings’ list for anybody else', async () => {
    const m = await setup({ session: EMPLOYEE });
    await m.result(ACCOUNTS, { rows: [] });
    await m.reopen();
    expect(m.params(ACCOUNTS)).toEqual([{}]);
    expect(m.wrapper.findComponent(InboxEmpty).props('reason')).toBe('none');
  });

  it('says the app is off in place of the list', async () => {
    const m = await setup();
    m.net.lastStream().push(errorFrame(m.subId(LIST), 'app_inactive'));
    await flush();
    expect(m.find('email-inbox-inactive').exists()).toBe(true);
    expect(m.wrapper.findComponent(ConversationTable).exists()).toBe(false);
  });

  it('says why the list could not be loaded, with «Retry»', async () => {
    const m = await setup();
    await m.result(ACCOUNTS, { rows: [account()] });
    m.net.lastStream().push(errorFrame(m.subId(LIST), 'boom'));
    await flush();
    expect(m.wrapper.findComponent(ConversationTable).props('error')).toBe('The conversations could not be loaded');
  });

  it('mounts the conversation’s window in a place of its own, never before another window', async () => {
    // Ionic moves a window it presented out of its place: a window mounted before it would be inserted before a node that
    // is no longer there, and the browser refuses it (the conversation never opened after «Write an email»).
    const m = await setup();
    await m.result(ACCOUNTS, { rows: [account()] });
    await m.router.replace({ query: { conversation: 'c1' } });
    await flush();
    const slot = m.find('email-inbox-window-slot');
    expect(slot.findComponent(ConversationWindow).exists()).toBe(true);
    expect(slot.element.children).toHaveLength(1);
  });

  it('keeps its looks in its components: no style of its own', () => {
    expect(source).not.toMatch(/<style|style="/);
  });
});
