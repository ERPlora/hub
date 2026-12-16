// Email inbox › Inbox (EMAIL_INBOX-F05, F09, F11, F13; «Bandeja de entrada»): opening it asks to read the accounts now;
// the person's accounts beside the conversations of the chosen one (or all) and view, with their unread figures; a
// conversation, or «Write an email», opens in the page beside the list (or on the whole page), kept in the address, and
// the new email's conversation once sent; leaving what is being written asks first; with no account, why and what to
// do; the app off or no permission, in place of the list.
import { unsavedOn } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { answerUnsavedQuestion } from '../../../../base/frontend/__tests__/unsaved-form';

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
  READER,
} from '../__tests__/mount-inbox';
import AccountColumn from '../components/AccountColumn.vue';
import ComposePane from '../components/ComposePane.vue';
import ConnectAccountModal from '../components/ConnectAccountModal.vue';
import ConversationPane from '../components/ConversationPane.vue';
import ConversationTable from '../components/ConversationTable.vue';
import FilterChips from '../components/FilterChips.vue';
import InboxEmpty from '../components/InboxEmpty.vue';
import InboxLayout from '../components/InboxLayout.vue';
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

  it('opens a conversation beside the list, kept in the address, and closes it with its own way out', async () => {
    const m = await setup();
    await m.result(ACCOUNTS, { rows: [account()] });
    m.wrapper.findComponent(ConversationTable).vm.$emit('open', conversation());
    await flush();
    expect(m.router.currentRoute.value.query.conversation).toBe('c1');
    expect(m.wrapper.findComponent(InboxLayout).props('open')).toBe(true);
    expect(m.wrapper.findComponent(ConversationPane).props('conversationId')).toBe('c1');
    expect(m.wrapper.findComponent(ConversationTable).exists(), 'the list stays as it was under it').toBe(true);
    expect(m.wrapper.findComponent(ConversationTable).props('current'), 'its row marked in the list').toBe('c1');
    m.wrapper.findComponent(ConversationPane).vm.$emit('close');
    await flush();
    expect(m.router.currentRoute.value.query.conversation).toBeUndefined();
    expect(m.wrapper.findComponent(ConversationPane).exists()).toBe(false);
    expect(m.wrapper.findComponent(ConversationTable).props('current')).toBeNull();
  });

  it('opens what a link names, also over the list the bell leads to', async () => {
    const m = await setup({ path: '/email_inbox/inbox?assigned=me&conversation=c7' });
    await m.result(ACCOUNTS, { rows: [account()] });
    await m.reopen();
    expect(m.wrapper.findComponent(ConversationPane).props('conversationId')).toBe('c7');
    expect(m.params(LIST).at(-1)).toMatchObject({ assigned: 'me' });
  });

  it('writes an email from the chosen account in its place and opens its conversation once sent', async () => {
    const m = await setup();
    await m.result(ACCOUNTS, { rows: [account()] });
    m.wrapper.findComponent(AccountColumn).vm.$emit('update:selected', 'a1');
    m.wrapper.findComponent(ConversationTable).vm.$emit('compose');
    await flush();
    expect(m.router.currentRoute.value.query.compose).toBe('new');
    expect(m.wrapper.findComponent(ComposePane).props()).toMatchObject({ accounts: [account()], accountId: 'a1' });
    m.wrapper.findComponent(ComposePane).vm.$emit('sent', 'c9');
    await flush();
    expect(m.router.currentRoute.value.query).toMatchObject({ conversation: 'c9' });
    expect(m.router.currentRoute.value.query.compose).toBeUndefined();
    expect(m.wrapper.findComponent(ConversationPane).props('conversationId')).toBe('c9');
  });

  it('opens no new email for whoever may not answer, even from a link', async () => {
    const m = await setup({ session: READER, path: '/email_inbox/inbox?compose=new' });
    await m.result(ACCOUNTS, { rows: [account()] });
    expect(m.wrapper.findComponent(ComposePane).exists()).toBe(false);
    expect(m.wrapper.findComponent(InboxLayout).props('open')).toBe(false);
  });

  it('asks before throwing away what is being written, and keeps it on «Keep editing»', async () => {
    const m = await setup({ path: '/email_inbox/inbox?conversation=c1' });
    await m.result(ACCOUNTS, { rows: [account()] });
    m.wrapper.findComponent(ConversationPane).vm.$emit('dirty', true);
    await flush();
    expect(unsavedOn(m.wrapper.findComponent(InboxLayout).element), 'the bar asks before leaving the screen').toBe(true);
    const ways: [string, () => void][] = [
      ['its own way out', () => m.wrapper.findComponent(ConversationPane).vm.$emit('close')],
      ['another conversation', () => m.wrapper.findComponent(ConversationTable).vm.$emit('open', conversation({ id: 'c2' }))],
      ['a new email', () => m.wrapper.findComponent(ConversationTable).vm.$emit('compose')],
    ];
    for (const [way, take] of ways) {
      take();
      await flush();
      expect(document.body.textContent, way).toContain('Discard changes?');
      expect(document.body.textContent, way).toContain('What you wrote has not been sent.');
      await answerUnsavedQuestion('keep');
      expect(m.router.currentRoute.value.query.conversation, way).toBe('c1');
    }
    m.wrapper.findComponent(ConversationTable).vm.$emit('open', conversation({ id: 'c2' }));
    await flush();
    await answerUnsavedQuestion('discard');
    await flush();
    expect(m.router.currentRoute.value.query.conversation).toBe('c2');
    expect(unsavedOn(m.wrapper.findComponent(InboxLayout).element)).toBe(false);
  });

  it('while what is open is sending, keeps it: no other row, no new email and no way out until it is done', async () => {
    const m = await setup({ path: '/email_inbox/inbox?conversation=c1' });
    await m.result(ACCOUNTS, { rows: [account()] });
    m.wrapper.findComponent(ConversationPane).vm.$emit('dirty', true);
    m.wrapper.findComponent(ConversationPane).vm.$emit('sending', true);
    await flush();
    m.wrapper.findComponent(ConversationTable).vm.$emit('open', conversation({ id: 'c2' }));
    m.wrapper.findComponent(ConversationTable).vm.$emit('compose');
    m.wrapper.findComponent(ConversationPane).vm.$emit('close');
    await flush();
    expect(document.body.textContent).not.toContain('Discard changes?');
    expect(m.router.currentRoute.value.query).toEqual({ conversation: 'c1' });
    m.wrapper.findComponent(ConversationPane).vm.$emit('sending', false);
    m.wrapper.findComponent(ConversationPane).vm.$emit('dirty', false);
    m.wrapper.findComponent(ConversationTable).vm.$emit('open', conversation({ id: 'c2' }));
    await flush();
    expect(m.router.currentRoute.value.query.conversation).toBe('c2');
  });

  it('gives the focus back to the row that opened the conversation once it closes', async () => {
    const m = await setup({ attachTo: document.body });
    await m.result(ACCOUNTS, { rows: [account()] });
    await m.result(LIST, conversationPage([conversation()]));
    const row = document.querySelector<HTMLElement>('[data-testid="email-inbox-row"]')!;
    row.focus();
    m.wrapper.findComponent(ConversationTable).vm.$emit('open', conversation());
    await flush();
    expect(document.activeElement, 'the title of what opened').not.toBe(row);
    m.wrapper.findComponent(ConversationPane).vm.$emit('close');
    await flush();
    expect(document.activeElement).toBe(row);
    m.wrapper.unmount();
  });

  it('opens the same conversation again without asking anything', async () => {
    const m = await setup({ path: '/email_inbox/inbox?conversation=c1' });
    await m.result(ACCOUNTS, { rows: [account()] });
    m.wrapper.findComponent(ConversationPane).vm.$emit('dirty', true);
    m.wrapper.findComponent(ConversationTable).vm.$emit('open', conversation());
    await flush();
    expect(document.body.textContent).not.toContain('Discard changes?');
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

  it('keeps its looks in its components: no style of its own', () => {
    expect(source).not.toMatch(/<style|style="/);
  });
});
