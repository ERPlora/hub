// Settings › the email accounts (EMAIL_INBOX-F01–F04; «Ajustes»): every account with its state, who sees it and its last
// reading (on the business clock); «Connect an account»; per row «Who sees it», «Correct» and «Disconnect», asked first
// and then «Account disconnected.»; loading, empty and error states.
import { ConfirmDialog, DataTable, EmptyState } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { offeredRowActions } from '@erplora/ui/testing/data-table';
import { account, click, flush, mountInbox, words, prop } from '../__tests__/mount-inbox';
import AccessModal from './AccessModal.vue';
import AccountSettings from './AccountSettings.vue';
import ConnectAccountModal from './ConnectAccountModal.vue';
import FixAccountModal from './FixAccountModal.vue';

type Column = { key: string; format: (value: unknown, row: unknown) => string };

const ROWS = [
  account({ is_chat: true, people: [{ id: 'p1', name: 'Lucía' }, { id: 'p2', name: 'Marta' }], connected_by: { id: 'p1', name: 'Lucía' } }),
  account({ id: 'a2', address: 'info@salon.example', status: 'password_rejected', synced_at: null, people: [{ id: 'p1', name: 'Lucía' }] }),
];

async function mountSettings(answer: [number, unknown] = [200, { id: 'a2' }]) {
  const m = await mountInbox(AccountSettings, { path: '/email_inbox/settings', api: () => Response.json(answer[1], { status: answer[0] }) });
  await m.live();
  await m.result('base.business.get', { timezone: 'Europe/Madrid' });
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  return { ...m, table };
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
    expect(labels).toEqual(['Who sees it', 'Correct', 'Disconnect']);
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
    expect(m.find('email-inbox-disconnect').text()).toContain('The emails stay in the mailbox.');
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
});
