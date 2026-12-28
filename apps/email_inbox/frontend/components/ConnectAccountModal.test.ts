// «Connect an account» (EMAIL_INBOX-F01, F02): the address and the password; while the Hub looks for the settings it
// says so; Google's app password step by step, Microsoft's notice that it cannot be connected yet (and «Connect» off);
// the servers in «Advanced settings», folded, with what was found written in, opened by itself when nothing was found
// or the server refuses one of them, and sent only while open; «Connect» tries them and says the server's reason; once the server takes the account it says so (`connected`,
// with its id and address) and the same window goes on with «Who sees it», saved with «Save»; it says `close` whenever
// it closes. An address whose email is at Microsoft signs in with Microsoft instead (EMAIL_INBOX-F23).
import { FormModal } from '@erplora/ui/components';
import type { ApiError } from '@erplora/ui/sdk';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { itTellsTheCorrectedFieldApart } from '../../../../base/frontend/__tests__/same-words-refusal';
import { flush, ionChecked, ionValue, marked, mountInbox, prop } from '../__tests__/mount-inbox';
import type { MicrosoftReturn } from '../composables/useMicrosoftReturn';
import ConnectAccountModal from './ConnectAccountModal.vue';
import MicrosoftSignIn from './MicrosoftSignIn.vue';

const TEAM = { rows: [{ id: '01a16000-0000-7000-8000-0000000000a1', name: 'Lucía', role: 'hub_owner' }, { id: 'p2', name: 'Marta', role: 'hub_employee' }], total: 2, limit: 100, offset: 0 };
type Answers = Record<string, [number, unknown] | (() => Promise<Response>)>;

/** What an Ionic element holds (its `value`), set as a property, never as an attribute. */
const held = (el: Element): unknown => (el as unknown as { value?: unknown }).value;

const DISCOVER = '/api/email_inbox/accounts/discover';
const FOUND = {
  found: true,
  is_gmail: false,
  imap_host: 'ssl0.ovh.net',
  imap_port: 993,
  imap_security: 'ssl',
  imap_username: 'reservas@salon.example',
  smtp_host: 'ssl0.ovh.net',
  smtp_port: 465,
  smtp_security: 'ssl',
  smtp_username: 'reservas@salon.example',
};

async function mountConnect(answers: Answers = {}, returned: MicrosoftReturn | null = null, locale: 'en' | 'es' = 'en') {
  const m = await mountInbox(ConnectAccountModal, {
    locale,
    props: { isOpen: true, returned },
    api: ({ url }) => {
      const path = new URL(url, 'http://a.localhost').pathname;
      const answer = answers[path] ?? [200, { found: true, is_gmail: false }];
      if (typeof answer === 'function') return answer();
      return Response.json(answer[1], { status: answer[0] });
    },
  });
  const modal = () => m.wrapper.findComponent(FormModal as unknown as Component);
  /** Ionic's accordion group says its open accordion by its value: «advanced», or none. */
  const advanced = () => m.find('email-inbox-connect-advanced').element;
  const unfolded = () => held(advanced()) === 'advanced';
  const passwordLabel = () => (m.find('email-inbox-connect-password').element as HTMLElement & { label?: string }).label;
  const connectBody = () => m.sent().filter((call) => call.path === '/api/email_inbox/accounts/connect').at(-1)?.body;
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
  return { ...m, modal, fill, submit, advanced, unfolded, passwordLabel, connectBody };
}

const CONNECTED = { id: 'acc1', address: 'reservas@salon.example', status: 'importing' };
const CONSENT = 'https://login.microsoftonline.com/organizations/v2.0/adminconsent?client_id=hub';
const AT_MICROSOFT: Answers = { [DISCOVER]: [200, { found: false, is_gmail: false, microsoft: true }] };
const LOOKUP_FAILS: Answers = { [DISCOVER]: [503, { error: { code: 'email_inbox.server_unreachable', message: 'No.' } }] };
const apiError = (status: number, code: string, message: string) =>
  Object.assign(new Error(message), { status, code, details: {} }) as ApiError;
const APPROVAL = apiError(409, 'email_inbox.microsoft_admin_approval', 'Your organization asks an administrator to approve ERPlora.');
const DENIED = Object.assign(new Error('Permission was not given to ERPlora at Microsoft.'), {
  status: 409,
  code: 'email_inbox.microsoft_denied',
  details: {},
}) as ApiError;
const ANSWERS_WITH_TEAM: Answers = { '/api/email_inbox/agents': [200, TEAM] };

describe('ConnectAccountModal', () => {
  it('asks the address and the password, to «Connect»', async () => {
    const m = await mountConnect();
    expect(m.modal().props()).toMatchObject({ open: true, title: 'Connect an account', submitLabel: 'Connect' });
    expect((m.find('email-inbox-connect-address').element as HTMLElement & { label?: string }).label).toBe('Email address');
    expect((m.find('email-inbox-connect-password').element as HTMLElement & { type?: string }).type).toBe('password');
  });

  it('says it is looking for the settings while the Hub looks, and nothing more', async () => {
    let answer: (response: Response) => void = () => undefined;
    const m = await mountConnect({ [DISCOVER]: () => new Promise((resolve) => (answer = resolve)) });
    await m.fill('email-inbox-connect-address', 'reservas@salon.example');
    const looking = m.find('email-inbox-connect-looking');
    expect([looking.text(), looking.attributes('role')]).toEqual(['Looking for the settings…', 'status']);
    answer(Response.json(FOUND));
    await flush();
    await flush();
    expect(m.find('email-inbox-connect-looking').exists()).toBe(false);
  });

  it('guides Google’s app password, with its steps and its page, and names the field after it', async () => {
    const m = await mountConnect({ [DISCOVER]: [200, { ...FOUND, is_gmail: true, imap_host: 'imap.gmail.com' }] });
    expect(m.passwordLabel()).toBe('Password');
    await m.fill('email-inbox-connect-address', 'citas@salon.example');
    expect(m.find('email-inbox-connect-google').text()).toContain('Google needs an app password');
    expect(m.find('email-inbox-connect-google-app-passwords').exists()).toBe(true);
    expect(m.passwordLabel()).toBe('App password');
  });

  it('says nothing of Google for an address whose email is elsewhere', async () => {
    const m = await mountConnect({ [DISCOVER]: [200, FOUND] });
    await m.fill('email-inbox-connect-address', 'reservas@salon.example');
    expect([m.find('email-inbox-connect-google').exists(), m.passwordLabel()]).toEqual([false, 'Password']);
  });

  it('says Microsoft accounts cannot be connected yet, and «Connect» cannot be pressed', async () => {
    const m = await mountConnect({ '/api/email_inbox/accounts/discover': [422, { error: { code: 'email_inbox.microsoft_unsupported', message: 'No.' } }] });
    await m.fill('email-inbox-connect-address', 'salon@outlook.com');
    expect(m.find('email-inbox-connect-microsoft').text()).toContain('Microsoft 365 and Outlook.com accounts cannot be connected yet.');
    expect(prop(m.modal(), 'submitDisabled')).toBe(true);
  });

  it('opens «Advanced settings» by itself when the servers were not found, and sends them', async () => {
    const m = await mountConnect({
      '/api/email_inbox/accounts/discover': [200, { found: false, is_gmail: false }],
      '/api/email_inbox/accounts/connect': [200, CONNECTED],
    });
    await m.fill('email-inbox-connect-address', 'hola@peluqueria.example');
    expect(m.find('email-inbox-connect-not-found').text()).toContain('The server of this domain was not found');
    expect(m.unfolded()).toBe(true);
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

  it('keeps the servers found in «Advanced settings», folded, and sends them only once it is opened', async () => {
    const m = await mountConnect({ [DISCOVER]: [200, FOUND], '/api/email_inbox/accounts/connect': [200, CONNECTED] });
    expect(m.advanced().tagName).toBe('ION-ACCORDION-GROUP');
    expect(m.find('email-inbox-connect-advanced-toggle').html()).toContain('>Advanced settings</ion-label>');
    await m.fill('email-inbox-connect-address', 'reservas@salon.example');
    await m.fill('email-inbox-connect-password', 'secret');
    expect(m.unfolded()).toBe(false);
    expect(held(m.find('email-inbox-imap-host').element)).toBe('ssl0.ovh.net');
    await m.submit();
    expect(m.connectBody()).toEqual({ address: 'reservas@salon.example', password: 'secret' });
  });

  it('forgets the servers found for an address once it changes, unless they were corrected', async () => {
    const m = await mountConnect({ [DISCOVER]: [200, FOUND] });
    await m.fill('email-inbox-connect-address', 'reservas@salon.example');
    await m.fill('email-inbox-connect-address', 'reservas@salon');
    expect(held(m.find('email-inbox-imap-host').element)).toBe('');
    expect(held(m.find('email-inbox-imap-username').element)).toBe('reservas@salon');
    await m.fill('email-inbox-connect-address', 'reservas@salon.example');
    await ionValue(m.find('email-inbox-imap-host').element, 'mail.salon.example', 'ionInput');
    await m.fill('email-inbox-connect-address', 'reservas@salon');
    expect(held(m.find('email-inbox-imap-host').element)).toBe('mail.salon.example');
  });

  it('sends what is written in «Advanced settings» once it is opened by hand, and folds again', async () => {
    const m = await mountConnect({ [DISCOVER]: [200, FOUND], '/api/email_inbox/accounts/connect': [409, { error: { code: 'email_inbox.password_rejected', message: 'No.' } }] });
    await m.fill('email-inbox-connect-address', 'reservas@salon.example');
    await m.fill('email-inbox-connect-password', 'secret');
    await ionValue(m.advanced(), 'advanced');
    // A field inside speaks with an `ionChange` that bubbles up to the group: it does not fold it.
    await ionValue(m.find('email-inbox-imap-security').element, 'starttls');
    await ionValue(m.find('email-inbox-imap-port').element, '143', 'ionInput');
    expect(m.unfolded()).toBe(true);
    await m.submit();
    expect(m.connectBody()).toEqual({
      address: 'reservas@salon.example',
      password: 'secret',
      ...FOUND,
      found: undefined,
      is_gmail: undefined,
      imap_port: 143,
      imap_security: 'starttls',
    });
    await ionValue(m.advanced(), undefined);
    expect(m.unfolded()).toBe(false);
  });

  it.each([
    ['finds no settings', 422, 'email_inbox.server_not_found', undefined],
    ['finds a server that is no public internet address', 422, 'email_inbox.server_not_allowed', { smtp_host: 'No.' }],
    ['finds a server that does not answer', 503, 'email_inbox.server_unreachable', undefined],
  ])('opens «Advanced settings» when «Connect» %s, to correct it', async (_case, status, code, fields) => {
    const m = await mountConnect({
      [DISCOVER]: [200, FOUND],
      '/api/email_inbox/accounts/connect': [status, { error: { code, message: 'No.', fields } }],
    });
    await m.fill('email-inbox-connect-address', 'reservas@salon.example');
    await m.fill('email-inbox-connect-password', 'secret');
    await m.submit();
    expect(m.unfolded()).toBe(true);
  });

  it('keeps «Advanced settings» folded when the server refuses the password', async () => {
    const m = await mountConnect({
      [DISCOVER]: [200, FOUND],
      '/api/email_inbox/accounts/connect': [409, { error: { code: 'email_inbox.password_rejected', message: 'No.' } }],
    });
    await m.fill('email-inbox-connect-address', 'reservas@salon.example');
    await m.fill('email-inbox-connect-password', 'secret');
    await m.submit();
    expect(m.unfolded()).toBe(false);
  });

  it('marks the address and the password with what the server says of each, not on top', async () => {
    const m = await mountConnect({
      [DISCOVER]: [200, FOUND],
      '/api/email_inbox/accounts/connect': [
        422,
        { error: { code: 'invalid_payload', message: 'Check the highlighted details.', fields: { address: 'Enter a valid email address.', password: 'This field is required.' } } },
      ],
    });
    await m.fill('email-inbox-connect-address', 'reservas@salon.example');
    await m.submit();
    expect(marked(m.find('email-inbox-connect-password'))).toEqual(['This field is required.', true]);
    expect(marked(m.find('email-inbox-connect-address'))).toEqual(['Enter a valid email address.', true]);
    expect(m.find('email-inbox-connect-error').text()).toBe('Check the highlighted details.');
  });

  const REQUIRED = 'This field is required.';
  const NOT_PUBLIC = 'That server cannot be used: it is not a public internet address.';
  it.each([
    ['empty', '', { imap_host: REQUIRED, smtp_host: REQUIRED }],
    ['on the internal network', '10.0.0.5', { imap_host: NOT_PUBLIC, smtp_host: NOT_PUBLIC }],
  ])('takes the reason away from a server %s once the Hub writes in the one it found, and keeps the others', async (_case, typed, fields) => {
    let discovered: object = { found: false, is_gmail: false };
    const m = await mountConnect({
      [DISCOVER]: async () => Response.json(discovered),
      '/api/email_inbox/accounts/connect': [422, { error: { code: 'invalid_payload', message: 'Check the highlighted details.', fields: { ...fields, password: REQUIRED } } }],
    });
    await m.fill('email-inbox-connect-address', 'zzp@gmial-zzp.es');
    await ionValue(m.find('email-inbox-imap-host').element, typed, 'ionInput');
    await ionValue(m.find('email-inbox-smtp-host').element, typed, 'ionInput');
    await m.submit();
    expect([marked(m.find('email-inbox-imap-host')), marked(m.find('email-inbox-smtp-host'))]).toEqual([
      [fields.imap_host, true],
      [fields.smtp_host, true],
    ]);
    discovered = { ...FOUND, is_gmail: true, imap_host: 'imap.gmail.com', smtp_host: 'smtp.gmail.com' };
    await m.fill('email-inbox-connect-address', 'zzp.prueba@gmail.com');
    expect(held(m.find('email-inbox-imap-host').element)).toBe('imap.gmail.com');
    expect([marked(m.find('email-inbox-imap-host')), marked(m.find('email-inbox-smtp-host'))]).toEqual([
      ['', false],
      ['', false],
    ]);
    expect(marked(m.find('email-inbox-connect-password'))).toEqual([REQUIRED, true]);
  });

  itTellsTheCorrectedFieldApart(['imap_host', 'smtp_host'], async (locale, refusal) => {
    const m = await mountConnect(
      { [DISCOVER]: [200, { found: false, is_gmail: false }], '/api/email_inbox/accounts/connect': [422, refusal] },
      null,
      locale,
    );
    await m.fill('email-inbox-connect-address', 'hola@peluqueria.example');
    const field = (key: string) => m.find(`email-inbox-${key.replace('_', '-')}`).element;
    return { field, send: m.submit, settle: flush };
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

  it('signs in with Microsoft instead of the password once the Hub says the email is there', async () => {
    const m = await mountConnect(AT_MICROSOFT);
    await m.fill('email-inbox-connect-address', 'citas@salon.example');
    const signIn = m.wrapper.findComponent(MicrosoftSignIn as unknown as Component);
    expect(signIn.props()).toMatchObject({ address: 'citas@salon.example', accountId: undefined, approvalMessage: '' });
    expect(m.find('email-inbox-connect-password').exists()).toBe(false);
    expect(m.find('email-inbox-connect-advanced').exists()).toBe(false);
    expect(m.find('email-inbox-connect-submit').exists()).toBe(false);
    expect(m.find('email-inbox-connect-cancel').text()).toBe('Cancel');
  });

  it('says it is connecting with Microsoft while the Hub finishes the return', async () => {
    const m = await mountConnect({}, { state: 'connecting', attempt: { address: 'citas@salon.example' }, account: null, failure: null });
    const connecting = m.find('email-inbox-connect-microsoft-connecting');
    expect([connecting.attributes('role'), connecting.text()]).toEqual(['status', 'Connecting with Microsoft…']);
    expect(m.find('email-inbox-connect-address').exists()).toBe(false);
  });

  it('goes on with «Who sees it» once the Microsoft account is connected', async () => {
    const account = { id: 'acc9', address: 'citas@salon.example', status: 'importing' as const, reconnected: false };
    const m = await mountConnect(ANSWERS_WITH_TEAM, { state: 'connected', attempt: null, account, failure: null });
    expect(m.modal().props()).toMatchObject({ title: 'Who sees it', submitLabel: 'Save' });
    expect(m.wrapper.emitted('connected')).toEqual([[{ id: 'acc9', address: 'citas@salon.example' }]]);
  });

  it('comes back to the address with why it failed and the button again', async () => {
    const back: MicrosoftReturn = { state: 'failed', attempt: { address: 'citas@salon.example' }, account: null, failure: DENIED };
    const m = await mountConnect(AT_MICROSOFT, back);
    await new Promise((resolve) => setTimeout(resolve, 650));
    await flush();
    await flush();
    expect(prop(m.modal(), 'error')).toMatchObject({ message: 'Permission was not given to ERPlora at Microsoft.' });
    expect(held(m.find('email-inbox-connect-address').element)).toBe('citas@salon.example');
    expect(m.wrapper.findComponent(MicrosoftSignIn as unknown as Component).exists()).toBe(true);
  });

  it('signs the same account in again after its sign-in failed', async () => {
    const attempt = { address: 'citas@salon.example', accountId: 'acc1' };
    const m = await mountConnect(AT_MICROSOFT, { state: 'failed', attempt, account: null, failure: DENIED });
    await new Promise((resolve) => setTimeout(resolve, 650));
    await flush();
    await flush();
    expect(prop(m.modal(), 'title')).toBe('Sign in with Microsoft again');
    expect(prop(m.wrapper.findComponent(MicrosoftSignIn as unknown as Component), 'accountId')).toBe('acc1');
    expect((m.find('email-inbox-connect-address').element as HTMLElement & { readonly?: boolean }).readonly).toBe(true);
  });

  it('sends nothing when Enter is pressed in the address of a Microsoft mailbox', async () => {
    const m = await mountConnect(AT_MICROSOFT);
    await m.fill('email-inbox-connect-address', 'citas@salon.example');
    await m.submit();
    expect(m.sent().map((call) => call.path)).toEqual([DISCOVER]);
    expect(prop(m.modal(), 'error')).toBeNull();
  });

  it('once Microsoft asks for an administrator, says so beside the button, with the link the sign-in remembered', async () => {
    const attempt = { address: 'citas@salon.example', adminConsentUrl: CONSENT };
    const m = await mountConnect(LOOKUP_FAILS, { state: 'failed', attempt, account: null, failure: APPROVAL });
    await flush();
    expect(prop(m.modal(), 'error')).toBeNull();
    const signIn = m.wrapper.findComponent(MicrosoftSignIn as unknown as Component);
    expect(signIn.props()).toMatchObject({ approvalMessage: APPROVAL.message, adminConsentUrl: CONSENT });
  });

  it('signs an account in again with Microsoft even when looking its address up fails', async () => {
    const attempt = { address: 'citas@salon.example', accountId: 'acc1' };
    const m = await mountConnect(LOOKUP_FAILS, { state: 'failed', attempt, account: null, failure: DENIED });
    await new Promise((resolve) => setTimeout(resolve, 650));
    await flush();
    await flush();
    expect(prop(m.wrapper.findComponent(MicrosoftSignIn as unknown as Component), 'accountId')).toBe('acc1');
    expect(m.find('email-inbox-connect-password').exists()).toBe(false);
  });
});
