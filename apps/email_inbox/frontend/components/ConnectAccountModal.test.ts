// «Connect an account» (EMAIL_INBOX-F01, F02), the window other apps open too (the business's chat): the address and
// the password; Gmail's notice with Google's help, Microsoft's that it cannot be connected yet (and «Connect» off);
// the servers by hand when they were not found or when asked; «Connect» tries them and says the server's reason; once
// the server takes the account it says so (`connected`, with its id and address) and the same window goes on with «Who
// sees it», saved with «Save»; it says `close` whenever it closes.
import { FormModal } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { click, flush, ionChecked, ionValue, mountInbox, prop } from '../__tests__/mount-inbox';
import ConnectAccountModal from './ConnectAccountModal.vue';

const TEAM = { rows: [{ id: '01a16000-0000-7000-8000-0000000000a1', name: 'Lucía', role: 'hub_owner' }, { id: 'p2', name: 'Marta', role: 'hub_employee' }], total: 2, limit: 100, offset: 0 };
type Answers = Record<string, [number, unknown]>;

async function mountConnect(answers: Answers = {}) {
  const m = await mountInbox(ConnectAccountModal, {
    props: { isOpen: true },
    api: ({ url }) => {
      const path = new URL(url, 'http://a.localhost').pathname;
      const [status, body] = answers[path] ?? [200, { found: true, is_gmail: false }];
      return Response.json(body, { status });
    },
  });
  const modal = () => m.wrapper.findComponent(FormModal as unknown as Component);
  const fill = async (testid: string, value: string) => {
    await ionValue(m.find(testid).element, value, 'ionInput');
    // The servers are looked up once the person stops typing the address for a moment.
    if (testid === 'email-inbox-connect-address') await new Promise((resolve) => setTimeout(resolve, 650));
    await flush();
    await flush();
  };
  const submit = async () => {
    modal().vm.$emit('submit');
    await flush();
    await flush();
  };
  return { ...m, modal, fill, submit };
}

const CONNECTED = { id: 'acc1', address: 'reservas@salon.example', status: 'importing' };
const ANSWERS_WITH_TEAM: Answers = { '/api/email_inbox/agents': [200, TEAM] };

describe('ConnectAccountModal', () => {
  it('asks the address and the password, to «Connect»', async () => {
    const m = await mountConnect();
    expect(m.modal().props()).toMatchObject({ open: true, title: 'Connect an account', submitLabel: 'Connect' });
    expect((m.find('email-inbox-connect-address').element as HTMLElement & { label?: string }).label).toBe('Email address');
    expect((m.find('email-inbox-connect-password').element as HTMLElement & { type?: string }).type).toBe('password');
  });

  it('says Gmail needs an app password, with Google’s help', async () => {
    const m = await mountConnect({ '/api/email_inbox/accounts/discover': [200, { found: true, is_gmail: true }] });
    await m.fill('email-inbox-connect-address', 'salon@gmail.com');
    expect(m.find('email-inbox-connect-gmail').text()).toContain('Gmail does not take your usual password');
    expect(m.find('email-inbox-connect-gmail-help').attributes('href')).toBe('https://support.google.com/accounts/answer/185833');
  });

  it('says Microsoft accounts cannot be connected yet, and «Connect» cannot be pressed', async () => {
    const m = await mountConnect({ '/api/email_inbox/accounts/discover': [422, { error: { code: 'email_inbox.microsoft_unsupported', message: 'No.' } }] });
    await m.fill('email-inbox-connect-address', 'salon@outlook.com');
    expect(m.find('email-inbox-connect-microsoft').text()).toContain('Microsoft 365 and Outlook.com accounts cannot be connected yet.');
    expect(prop(m.modal(), 'submitDisabled')).toBe(true);
  });

  it('asks the servers by hand when they were not found, and sends them', async () => {
    const m = await mountConnect({
      '/api/email_inbox/accounts/discover': [200, { found: false, is_gmail: false }],
      '/api/email_inbox/accounts/connect': [200, CONNECTED],
    });
    await m.fill('email-inbox-connect-address', 'hola@peluqueria.example');
    expect(m.find('email-inbox-connect-not-found').text()).toContain('The server of this domain was not found');
    await m.fill('email-inbox-connect-password', 'secret');
    await ionValue(m.find('email-inbox-imap-host').element, 'imap.peluqueria.example', 'ionInput');
    await ionValue(m.find('email-inbox-smtp-host').element, 'smtp.peluqueria.example', 'ionInput');
    await m.submit();
    const connect = m.sent().find((call) => call.path === '/api/email_inbox/accounts/connect');
    expect(connect?.body).toEqual({
      address: 'hola@peluqueria.example',
      password: 'secret',
      imap_host: 'imap.peluqueria.example',
      imap_port: 993,
      imap_security: 'ssl',
      imap_username: 'hola@peluqueria.example',
      smtp_host: 'smtp.peluqueria.example',
      smtp_port: 465,
      smtp_security: 'ssl',
      smtp_username: 'hola@peluqueria.example',
    });
  });

  it('writes the servers by hand when asked', async () => {
    const m = await mountConnect();
    expect(m.find('email-inbox-imap-host').exists()).toBe(false);
    await click(m.find('email-inbox-connect-manual').element);
    expect(m.find('email-inbox-imap-host').exists()).toBe(true);
  });

  it('says what the server answered, and connects nothing', async () => {
    const m = await mountConnect({
      '/api/email_inbox/accounts/connect': [409, { error: { code: 'email_inbox.password_rejected', message: 'The server does not take the password: AUTHENTICATIONFAILED' } }],
    });
    await m.fill('email-inbox-connect-address', 'reservas@salon.example');
    await m.fill('email-inbox-connect-password', 'bad');
    await m.submit();
    expect(prop(m.modal(), 'error')).toMatchObject({ message: 'The server does not take the password: AUTHENTICATIONFAILED' });
    expect(m.wrapper.emitted('connected')).toBeUndefined();
  });

  it('says the account is connected, then goes on with «Who sees it» and saves it', async () => {
    const m = await mountConnect({
      ...ANSWERS_WITH_TEAM,
      '/api/email_inbox/accounts/connect': [200, CONNECTED],
      '/api/email_inbox/accounts/access': [200, { id: 'acc1', people: [] }],
    });
    await m.fill('email-inbox-connect-address', 'reservas@salon.example');
    await m.fill('email-inbox-connect-password', 'secret');
    await m.submit();
    expect(m.wrapper.emitted('connected')).toEqual([[{ id: 'acc1', address: 'reservas@salon.example' }]]);
    expect(m.modal().props()).toMatchObject({ title: 'Who sees it', submitLabel: 'Save' });
    await flush();
    await ionChecked(m.find('email-inbox-access-p2').element, true);
    await m.submit();
    const access = m.sent().find((call) => call.path === '/api/email_inbox/accounts/access');
    expect(access?.body).toEqual({ account_id: 'acc1', people: ['01a16000-0000-7000-8000-0000000000a1', 'p2'] });
    expect(m.wrapper.emitted('close')).toHaveLength(1);
  });

  it('says it closes whenever it closes', async () => {
    const m = await mountConnect();
    m.modal().vm.$emit('update:open', false);
    expect(m.wrapper.emitted('close')).toHaveLength(1);
  });
});
