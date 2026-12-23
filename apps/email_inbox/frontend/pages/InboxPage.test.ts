// Email inbox › Inbox (EMAIL_INBOX-F05, F09, F11, F13, F26, F27; «Bandeja de entrada»): opening it asks to read the
// accounts now; the person's accounts beside the conversations of the chosen one (or all) and view, with their unread
// figures, or «Drafts»; a conversation, or «Write an email», opens in the page beside the list (or on the whole page),
// kept in the address; what is sent says «Sent» with «Undo»; a note half written asks first before leaving; with no
// account, why and what to do; the app off or no permission, in place of the list.
import { unsavedOn } from '@erplora/ui/shell';
import type { VueWrapper } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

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
import DraftsTable from '../components/DraftsTable.vue';
import EmailFields from '../components/EmailFields.vue';
import FilterChips from '../components/FilterChips.vue';
import InboxEmpty from '../components/InboxEmpty.vue';
import InboxLayout from '../components/InboxLayout.vue';
import ViewSwitch from '../components/ViewSwitch.vue';
import InboxPage from './InboxPage.vue';
import source from './InboxPage.vue?raw';

const LIST = 'email_inbox.conversation.list';
const DRAFT_ID = '019b2c3d-0000-7000-8000-0000000000d1';
const SENT = { id: DRAFT_ID, conversation_id: 'c1', account_id: 'a1', send_at: new Date(Date.now() + 10_000).toISOString() };
const DRAFT = {
  id: DRAFT_ID,
  send_key: 'k1',
  account_id: 'a1',
  account_address: 'citas@salon.example',
  conversation_id: null,
  answers_id: null,
  to: [],
  cc: [],
  subject: 'Pedido',
  text: '',
  attachments: [],
  author_id: 'u1',
  author_name: 'Lucía',
  mine: true,
  status: 'draft',
  send_at: null,
  saved_at: '2026-12-03T11:00:00Z',
  version: 2,
};

const D1 = '019b2c3d-0000-7000-8000-0000000000e1';
const D2 = '019b2c3d-0000-7000-8000-0000000000e2';
const SUBJECTS: Record<string, string> = { [D1]: 'Uno', [D2]: 'Dos' };

/** The Hub, answering each draft read back with its own subject. */
function byDraft({ url }: { url: string }): Response {
  const asked = new URL(url, 'http://a.localhost');
  if (!asked.pathname.endsWith('/drafts/detail')) return Response.json({ accounts: 1 });
  const id = asked.searchParams.get('id') ?? '';
  return Response.json({ ...DRAFT, id, subject: SUBJECTS[id] ?? '' });
}

const subject = (m: { wrapper: VueWrapper }) => m.wrapper.findComponent(EmailFields).props('subject');

/** The page of a new email opened on its draft follows it live: it is written in once the Hub says it is a draft. */
async function opened(m: { result: (op: 'email_inbox.draft.get', data: unknown, match: Record<string, unknown>) => Promise<void> }, id: string) {
  await m.result('email_inbox.draft.get', { ...DRAFT, id, subject: SUBJECTS[id] ?? '' }, { id });
  await flush();
}

/** «Sent» with «Undo» is its own piece (`useUndoSend`): the page hands it what was sent and what to do once undone. */
const undoable = vi.hoisted(() => vi.fn());
vi.mock('../composables/useUndoSend', () => ({ useUndoSend: () => ({ undoable, undo: vi.fn() }) }));
/** «Scheduled for…» with «Undo» is its own piece too (`useScheduledSend`). */
const announce = vi.hoisted(() => vi.fn());
vi.mock('../composables/useScheduledSend', () => ({ useScheduledSend: () => ({ announce }) }));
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

  it('writes an email from the chosen account in its place and goes back to the list once sent, with «Undo»', async () => {
    undoable.mockClear();
    const m = await setup();
    await m.result(ACCOUNTS, { rows: [account()] });
    m.wrapper.findComponent(AccountColumn).vm.$emit('update:selected', 'a1');
    m.wrapper.findComponent(ConversationTable).vm.$emit('compose');
    await flush();
    expect(m.router.currentRoute.value.query.compose).toBe('new');
    expect(m.wrapper.findComponent(ComposePane).props()).toMatchObject({ accounts: [account()], accountId: 'a1', draftId: null });
    m.wrapper.findComponent(ComposePane).vm.$emit('sent', { ...SENT, conversation_id: null });
    await flush();
    expect(m.router.currentRoute.value.query.compose).toBeUndefined();
    expect(m.wrapper.findComponent(ComposePane).exists()).toBe(false);
    expect(undoable).toHaveBeenCalledWith({ ...SENT, conversation_id: null }, expect.any(Function));
  });

  it('opens the new email again with its draft when its sending is undone', async () => {
    undoable.mockClear();
    const m = await setup({ api: () => Response.json(DRAFT) });
    await m.result(ACCOUNTS, { rows: [account()] });
    m.wrapper.findComponent(ConversationTable).vm.$emit('compose');
    await flush();
    m.wrapper.findComponent(ComposePane).vm.$emit('sent', { ...SENT, id: DRAFT_ID, conversation_id: null });
    await flush();
    undoable.mock.calls.at(-1)![1](DRAFT);
    await flush();
    expect(m.router.currentRoute.value.query.compose).toBe(DRAFT_ID);
    expect(m.wrapper.findComponent(ComposePane).props('draftId')).toBe(DRAFT_ID);
  });

  it('names the new email’s draft in the address once it is kept, without a step more in the history', async () => {
    const m = await setup();
    await m.result(ACCOUNTS, { rows: [account()] });
    m.wrapper.findComponent(ConversationTable).vm.$emit('compose');
    await flush();
    const pushed = vi.spyOn(m.router, 'push');
    const writing = m.wrapper.findComponent(ComposePane).vm.$.uid;
    m.wrapper.findComponent(ComposePane).vm.$emit('saved', { id: DRAFT_ID, conversation_id: null });
    await flush();
    expect(m.router.currentRoute.value.query.compose).toBe(DRAFT_ID);
    expect(pushed).not.toHaveBeenCalled();
    expect(m.wrapper.findComponent(ComposePane).vm.$.uid).toBe(writing);
  });

  it('a reply sent says «Sent» with «Undo» and keeps its conversation open, also once undone', async () => {
    undoable.mockClear();
    const m = await setup({ path: '/email_inbox/inbox?conversation=c1' });
    await m.result(ACCOUNTS, { rows: [account()] });
    m.wrapper.findComponent(ConversationPane).vm.$emit('sent', SENT);
    await flush();
    expect(undoable).toHaveBeenCalledWith(SENT, expect.any(Function));
    expect(m.router.currentRoute.value.query.conversation).toBe('c1');
    undoable.mock.calls.at(-1)![1]({ ...DRAFT, conversation_id: 'c1' });
    await flush();
    expect(m.router.currentRoute.value.query.conversation).toBe('c1');
  });

  it('shows «Drafts» or «Scheduled» in place of the conversations, kept in the address, until an account is chosen', async () => {
    const m = await setup();
    await m.result(ACCOUNTS, { rows: [account()] });
    m.wrapper.findComponent(AccountColumn).vm.$emit('update:folder', 'drafts');
    await flush();
    expect(m.router.currentRoute.value.query.folder).toBe('drafts');
    expect(m.wrapper.findComponent(DraftsTable).exists()).toBe(true);
    expect(m.wrapper.findComponent(ConversationTable).exists()).toBe(false);
    expect(m.wrapper.findComponent(AccountColumn).props('folder')).toBe('drafts');
    m.wrapper.findComponent(AccountColumn).vm.$emit('update:folder', 'scheduled');
    await flush();
    expect(m.router.currentRoute.value.query.folder).toBe('scheduled');
    expect(m.wrapper.findComponent(DraftsTable).props('folder')).toBe('scheduled');
    m.wrapper.findComponent(AccountColumn).vm.$emit('update:folder', null);
    await flush();
    expect(m.router.currentRoute.value.query.folder).toBeUndefined();
    expect(m.wrapper.findComponent(ConversationTable).exists()).toBe(true);
  });

  it('opens a scheduled reply in its conversation and a scheduled new email on its page', async () => {
    const m = await setup({ path: '/email_inbox/inbox?folder=scheduled', api: () => Response.json(DRAFT) });
    await m.result(ACCOUNTS, { rows: [account()] });
    m.wrapper.findComponent(DraftsTable).vm.$emit('open', { id: DRAFT_ID, conversation_id: 'c1' });
    await flush();
    expect(m.router.currentRoute.value.query).toMatchObject({ folder: 'scheduled', conversation: 'c1' });
    m.wrapper.findComponent(DraftsTable).vm.$emit('open', { id: DRAFT_ID, conversation_id: null });
    await flush();
    expect(m.router.currentRoute.value.query).toMatchObject({ folder: 'scheduled', compose: DRAFT_ID });
  });

  it('says when a scheduled reply leaves, keeping its conversation; a scheduled new email goes back to the list', async () => {
    announce.mockClear();
    const later = { ...DRAFT, conversation_id: 'c1', status: 'scheduled', send_at: '2026-12-04T07:00:00Z' };
    const m = await setup({ path: '/email_inbox/inbox?conversation=c1' });
    await m.result(ACCOUNTS, { rows: [account()] });
    m.wrapper.findComponent(ConversationPane).vm.$emit('scheduled', later);
    await flush();
    expect(announce).toHaveBeenCalledWith(later, expect.any(Function));
    expect(m.router.currentRoute.value.query.conversation).toBe('c1');
    m.wrapper.findComponent(ConversationTable).vm.$emit('compose');
    await flush();
    m.wrapper.findComponent(ComposePane).vm.$emit('scheduled', { ...later, id: DRAFT_ID, conversation_id: null });
    await flush();
    expect(m.wrapper.findComponent(ComposePane).exists()).toBe(false);
    announce.mock.calls.at(-1)![1]({ ...DRAFT, conversation_id: null });
    await flush();
    expect(m.router.currentRoute.value.query.compose).toBe(DRAFT_ID);
  });

  it('opens a reply’s draft in its conversation and a new email’s on its page', async () => {
    const m = await setup({ path: '/email_inbox/inbox?folder=drafts', api: () => Response.json(DRAFT) });
    await m.result(ACCOUNTS, { rows: [account()] });
    m.wrapper.findComponent(DraftsTable).vm.$emit('open', { id: DRAFT_ID, conversation_id: 'c1' });
    await flush();
    expect(m.router.currentRoute.value.query).toMatchObject({ folder: 'drafts', conversation: 'c1' });
    m.wrapper.findComponent(DraftsTable).vm.$emit('open', { id: DRAFT_ID, conversation_id: null });
    await flush();
    expect(m.router.currentRoute.value.query).toMatchObject({ folder: 'drafts', compose: DRAFT_ID });
    expect(m.wrapper.findComponent(ComposePane).props('draftId')).toBe(DRAFT_ID);
  });

  it('opens each draft with its own words: one, another, then a new email', async () => {
    const m = await setup({ path: `/email_inbox/inbox?folder=drafts&compose=${D1}`, api: byDraft });
    await m.result(ACCOUNTS, { rows: [account()] });
    await opened(m, D1);
    expect(subject(m)).toBe('Uno');
    m.wrapper.findComponent(DraftsTable).vm.$emit('open', { id: D2, conversation_id: null });
    await flush();
    await opened(m, D2);
    expect(subject(m)).toBe('Dos');
    m.wrapper.findComponent(AccountColumn).vm.$emit('update:folder', null);
    await flush();
    m.wrapper.findComponent(ConversationTable).vm.$emit('compose');
    await flush();
    expect(subject(m)).toBe('');
  });

  it('opens again a new email undone, with its words, over another new email', async () => {
    const m = await setup({ api: byDraft });
    await m.result(ACCOUNTS, { rows: [account()] });
    m.wrapper.findComponent(ConversationTable).vm.$emit('compose');
    await flush();
    m.wrapper.findComponent(ComposePane).vm.$emit('sent', { ...SENT, id: D1, conversation_id: null });
    await flush();
    m.wrapper.findComponent(ConversationTable).vm.$emit('compose');
    await flush();
    undoable.mock.calls.at(-1)![1]({ ...DRAFT, id: D1 });
    await flush();
    await opened(m, D1);
    expect(subject(m)).toBe('Uno');
  });

  it('counts the person’s drafts and scheduled emails for the column', async () => {
    const m = await setup();
    await m.result(ACCOUNTS, { rows: [account()] });
    expect(m.params('email_inbox.draft.list')).toEqual(expect.arrayContaining([{ limit: 1 }, { limit: 1, scheduled: true }]));
    await m.result('email_inbox.draft.list', { rows: [], total: 4, limit: 1, offset: 0 }, { limit: 1 });
    await m.result('email_inbox.draft.list', { rows: [], total: 1, limit: 1, offset: 0 }, { limit: 1, scheduled: true });
    expect(m.wrapper.findComponent(AccountColumn).props('counts')).toEqual({ drafts: 4, scheduled: 1 });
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

  it('opens the new conversation of an email moved, with the accounts a forward may go from', async () => {
    const m = await setup({ path: '/email_inbox/inbox?conversation=c1' });
    await m.result(ACCOUNTS, { rows: [account()] });
    expect(m.wrapper.findComponent(ConversationPane).props('accounts')).toEqual([account()]);
    m.wrapper.findComponent(ConversationPane).vm.$emit('moved', { id: 'm2', conversation_id: 'c9', from_conversation_id: 'c1' });
    await flush();
    expect(m.router.currentRoute.value.query.conversation).toBe('c9');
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
