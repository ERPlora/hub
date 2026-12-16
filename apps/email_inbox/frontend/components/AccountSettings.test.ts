// Settings › the email accounts (EMAIL_INBOX-F01–F04; «Ajustes»): every account with its state, who sees it and its last
// reading (on the business clock); «Connect an account»; per row «Who sees it», «Correct» and «Disconnect», asked first
// and then «Account disconnected.»; loading, empty and error states; Microsoft accounts (EMAIL_INBOX-F03, F23).
import { ConfirmDialog, DataTable, EmptyState } from '@erplora/ui/components';
import { toastError, toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import type { Component } from 'vue';

import { clearLayout, layOutBox, offeredRowActions, openRow } from '@erplora/ui/testing/data-table';
import { account, click, flush, leaving as leaveTo, mountInbox, words, prop } from '../__tests__/mount-inbox';
import AccessModal from './AccessModal.vue';
import AccountSettings from './AccountSettings.vue';
import ConnectAccountModal from './ConnectAccountModal.vue';
import FixAccountModal from './FixAccountModal.vue';


type Column = { key: string; format: (value: unknown, row: unknown) => string };

const ROWS = [
  account({ is_chat: true, people: [{ id: 'p1', name: 'Lucía' }, { id: 'p2', name: 'Marta' }], connected_by: { id: 'p1', name: 'Lucía' } }),
  account({ id: 'a2', address: 'info@salon.example', status: 'password_rejected', synced_at: null, people: [{ id: 'p1', name: 'Lucía' }] }),
];

const GRAPH = account({ id: 'a3', address: 'ana@outlook.com', transport: 'graph', status: 'password_rejected', signed_in_as: 'ana@outlook.com' });

async function mountSettings(answer: [number, unknown] = [200, { id: 'a2' }], path = '/email_inbox/settings') {
  const m = await mountInbox(AccountSettings, { path, api: () => Response.json(answer[1], { status: answer[0] }) });
  await m.live();
  await m.result('base.business.get', { timezone: 'Europe/Madrid' });
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  return { ...m, table };
}

/** Settings with the Microsoft account `GRAPH`, whose row signs it in again, the Hub answering `answer`. */
async function signingInAgain(answer: [number, unknown]) {
  const m = await mountSettings(answer);
  await m.result('email_inbox.account.list', { rows: [GRAPH] });
  m.table().vm.$emit('action', { actionId: 'signInAgain', row: GRAPH });
  await flush();
  await flush();
  return m;
}

describe('AccountSettings', () => {
  it('asks every account, with Settings’ details', async () => {
    const m = await mountSettings();
    expect(m.params('email_inbox.account.list')).toEqual([{ settings: true }]);
  });

  it('lists each account with its state, who sees it and its last reading', async () => {
    const m = await mountSettings();
    await m.result('email_inbox.account.list', { rows: ROWS });
    expect(words(m.find('email-inbox-settings-account-a1').element)).toBe('citas@salon.example Business chat');
    const states = m.wrapper.findAll('[data-testid="email-inbox-settings-status"]').map((el) => el.text().trim());
    expect(states).toEqual(['Connected', 'Check the password']);
    const people = prop<Column[]>(m.table(), 'columns').find((c: { key: string }) => c.key === 'people')!;
    expect(people.format(null, ROWS[0])).toBe('Lucía, Marta');
    const lastRead = prop<Column[]>(m.table(), 'columns').find((c: { key: string }) => c.key === 'synced_at')!;
    expect(lastRead.format(ROWS[0].synced_at, ROWS[0])).toBe('Dec 3, 2026, 10:55 AM');
    expect(lastRead.format(null, ROWS[1])).toBe('—');
  });

  it('offers per row «Who sees it», «Correct» and «Disconnect»', async () => {
    const m = await mountSettings();
    await m.result('email_inbox.account.list', { rows: ROWS });
    expect(offeredRowActions(m.wrapper, 'a1')).toEqual(['access', 'fix', 'disconnect']);
    const labels = (prop(m.table(), 'actions') as { label: string }[]).map((action) => action.label);
    expect(labels).toEqual(['Who sees it', 'Correct', 'Sign in with Microsoft again', 'Disconnect']);
  });

  it('opens «Who sees it» and «Correct» for the row', async () => {
    const m = await mountSettings();
    await m.result('email_inbox.account.list', { rows: ROWS });
    m.table().vm.$emit('action', { actionId: 'access', row: ROWS[0] });
    await flush();
    expect(m.wrapper.findComponent(AccessModal).props()).toMatchObject({ open: true, account: ROWS[0] });
    m.table().vm.$emit('action', { actionId: 'fix', row: ROWS[1] });
    await flush();
    expect(m.wrapper.findComponent(FixAccountModal).props()).toMatchObject({ open: true, account: ROWS[1] });
  });

  it('connects an account with «+»', async () => {
    const m = await mountSettings();
    await m.result('email_inbox.account.list', { rows: ROWS });
    expect(prop(m.table(), 'labels')).toMatchObject({ add: 'Connect an account' });
    m.table().vm.$emit('add');
    await flush();
    expect(prop(m.wrapper.findComponent(ConnectAccountModal), 'isOpen')).toBe(true);
  });

  it('asks before disconnecting, then disconnects the account', async () => {
    const m = await mountSettings();
    await m.result('email_inbox.account.list', { rows: ROWS });
    m.table().vm.$emit('action', { actionId: 'disconnect', row: ROWS[1] });
    await flush();
    expect(prop(m.wrapper.findComponent(ConfirmDialog as unknown as Component), 'title')).toBe('Disconnect the account info@salon.example?');
    expect(m.find('email-inbox-disconnect').text()).toContain('its notes, its drafts and its scheduled emails are deleted from the Hub. The emails stay in the mailbox.');
    await click(m.find('email-inbox-disconnect-submit').element);
    await flush();
    expect(m.sent().map((call) => [call.path, call.body])).toEqual([['/api/email_inbox/accounts/disconnect', { account_id: 'a2' }]]);
  });

  it('says why an account could not be disconnected, and keeps it', async () => {
    const m = await mountSettings([503, { error: { code: 'boom', message: 'Try again.' } }]);
    await m.result('email_inbox.account.list', { rows: ROWS });
    m.table().vm.$emit('action', { actionId: 'disconnect', row: ROWS[1] });
    await flush();
    await click(m.find('email-inbox-disconnect-submit').element);
    await flush();
    expect(m.find('email-inbox-disconnect').text()).toContain('The account could not be disconnected: Try again.');
  });

  it('says there is no account yet, with «Connect an account»', async () => {
    const m = await mountSettings();
    await m.result('email_inbox.account.list', { rows: [] });
    expect(prop(m.wrapper.findComponent(EmptyState as unknown as Component), 'heading')).toBe('There is no email account yet.');
    await click(m.find('email-inbox-settings-connect-first').element);
    expect(prop(m.wrapper.findComponent(ConnectAccountModal), 'isOpen')).toBe(true);
  });

  it('offers a Microsoft account «Sign in with Microsoft again» in place of «Correct», and its chip says it is signed out', async () => {
    const m = await mountSettings();
    await m.result('email_inbox.account.list', { rows: [ROWS[0], GRAPH] });
    expect(offeredRowActions(m.wrapper, 'a3')).toEqual(['access', 'signInAgain', 'disconnect']);
    const chips = m.wrapper.findAll('[data-testid="email-inbox-settings-status"]');
    expect(chips.map((el) => el.text().trim())).toEqual(['Connected', 'Signed out']);
    expect([chips[1].attributes('title'), chips[1].attributes('aria-label')]).toEqual([
      'Sign in with Microsoft again',
      'Sign in with Microsoft again',
    ]);
    const status = prop<Column[]>(m.table(), 'columns').find((c: { key: string }) => c.key === 'status')!;
    expect(status.format(GRAPH.status, GRAPH)).toBe('Sign in with Microsoft again');
  });

  it('says the whole sentence when the state opens under the row', async () => {
    layOutBox(220, 390);
    onTestFinished(clearLayout);
    const m = await mountSettings();
    await m.result('email_inbox.account.list', { rows: [GRAPH] });
    expect(await openRow(m.wrapper, 'a3')).toMatchObject({ Status: 'Sign in with Microsoft again' });
  });

  it('leaves for Microsoft’s page to sign the account in again', async () => {
    leaveTo.mockReset();
    const m = await signingInAgain([200, { url: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize?state=s1' }]);
    expect(m.sent().map((call) => [call.path, call.body])).toEqual([['/api/email_inbox/accounts/microsoft/sign-in', { account_id: 'a3' }]]);
    expect(leaveTo).toHaveBeenCalledOnce();
  });

  it('says why signing in again could not start', async () => {
    await signingInAgain([409, { error: { code: 'email_inbox.demo', message: 'A demo connects no email account.' } }]);
    expect(vi.mocked(toastError)).toHaveBeenCalledWith('A demo connects no email account.');
  });

  it('opens «Connect an account» back from Microsoft, with Microsoft’s answer', async () => {
    const m = await mountSettings([200, { id: 'a9', address: 'citas@salon.example', status: 'importing', reconnected: false }], '/email_inbox/settings?microsoft_state=s1&microsoft_code=c1');
    const modal = m.wrapper.findComponent(ConnectAccountModal);
    expect(prop(modal, 'isOpen')).toBe(true);
    expect(prop<{ state: string }>(modal, 'returned').state).toBe('connected');
  });

  it('says a Microsoft account signed in again is connected again, with no window', async () => {
    const m = await mountSettings([200, { id: 'a3', address: 'ana@outlook.com', status: 'connected', reconnected: true }], '/email_inbox/settings?microsoft_state=s1&microsoft_code=c1');
    await flush();
    expect(vi.mocked(toastSuccess)).toHaveBeenCalledWith('ana@outlook.com is connected again.');
    expect(prop(m.wrapper.findComponent(ConnectAccountModal), 'isOpen')).toBe(false);
  });
});
