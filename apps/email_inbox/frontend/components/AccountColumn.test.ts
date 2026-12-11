// The inbox's accounts (EMAIL_INBOX-F09): «All» first and then each account the person has access to, the chat's one
// first with «Business chat» under its address, each with its unread conversations and «Check the password» when its
// server refused it («Sign in with Microsoft again» for a Microsoft account whose permission stopped working); the «+»
// to connect one only for whoever configures; on a phone the same choice in a selector.
import { describe, expect, it } from 'vitest';

import { account, click, EMPLOYEE, ionValue, mountInbox, words } from '../__tests__/mount-inbox';
import AccountColumn from './AccountColumn.vue';

const ACCOUNTS = [
  account({ id: 'chat', address: 'citas@salon.example', is_chat: true, unread: 2 }),
  account({ id: 'info', address: 'info@salon.example', unread: 3, status: 'password_rejected' }),
];

async function mountColumn(props: Record<string, unknown> = {}, session = undefined as typeof EMPLOYEE | undefined) {
  const m = await mountInbox(AccountColumn, { props: { accounts: ACCOUNTS, loading: false, selected: '', ...props }, session });
  const item = (id: string) => m.wrapper.find(`[data-testid="email-inbox-account-${id}"]`);
  return { ...m, item };
}

describe('AccountColumn', () => {
  it('lists «All» with every unread conversation, then each account by its address', async () => {
    const { item } = await mountColumn();
    expect(words(item('all').element)).toBe('All 5');
    expect(words(item('chat').element)).toBe('citas@ salon.example Business chat 2');
    expect(words(item('info').element)).toContain('info@ salon.example');
  });

  it('marks the account whose server refused its password', async () => {
    const { item } = await mountColumn();
    expect(item('info').find('[data-testid="email-inbox-account-check-password"]').text()).toBe('Check the password');
    expect(item('chat').find('[data-testid="email-inbox-account-check-password"]').exists()).toBe(false);
  });

  it('asks to sign in with Microsoft again on a Microsoft account whose permission stopped working', async () => {
    const graph = account({ id: 'ana', address: 'ana@outlook.com', transport: 'graph', status: 'password_rejected' });
    const { item } = await mountColumn({ accounts: [graph] });
    expect(item('ana').find('[data-testid="email-inbox-account-check-password"]').text()).toBe('Sign in with Microsoft again');
  });

  it('says which account is chosen and asks for another when one is tapped', async () => {
    const { item, wrapper } = await mountColumn({ selected: 'info' });
    expect(item('info').attributes('aria-current')).toBe('true');
    expect(item('all').attributes('aria-current')).toBeUndefined();
    await click(item('chat').element);
    await click(item('all').element);
    expect(wrapper.emitted('update:selected')).toEqual([['chat'], ['']]);
  });

  it('offers the same choice in a selector on a phone', async () => {
    const { wrapper, find } = await mountColumn({ selected: '' });
    const select = find('email-inbox-account-select');
    expect((select.element as HTMLElement & { label?: string }).label).toBe('Account');
    expect(select.findAll('ion-select-option').map((o) => o.text())).toEqual([
      'All accounts (5)',
      'citas@salon.example (2)',
      'info@salon.example (3)',
    ]);
    await ionValue(select.element, 'info');
    expect(wrapper.emitted('update:selected')).toEqual([['info']]);
  });

  it('offers to connect an account only to whoever configures', async () => {
    const admin = await mountColumn();
    const plus = admin.find('email-inbox-account-connect');
    expect(plus.attributes('aria-label')).toBe('Connect an account');
    expect(plus.attributes('title')).toBe('Connect an account');
    await click(plus.element);
    expect(admin.wrapper.emitted('connect')).toHaveLength(1);
    const employee = await mountColumn({}, EMPLOYEE);
    expect(employee.find('email-inbox-account-connect').exists()).toBe(false);
  });

  it('says it is loading until the accounts arrive', async () => {
    const { find } = await mountColumn({ accounts: undefined, loading: true });
    expect(find('email-inbox-accounts-loading').text()).toBe('Loading…');
  });
});
