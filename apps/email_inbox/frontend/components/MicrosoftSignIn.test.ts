// «Sign in with Microsoft» (EMAIL_INBOX-F23, F03): Microsoft's logo with its words, as Microsoft's brand asks; that a
// work, school or personal account will do; for a work account, why an administrator may have to approve ERPlora,
// with the link to send them, and how a shared mailbox signs in. Pressed, it asks the Hub for Microsoft's page, busy
// meanwhile, remembers what it started for and leaves for that page; a refusal stays in the window.
import { CopyField } from '@erplora/ui/components';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { flush, mountInbox, prop } from '../__tests__/mount-inbox';
import MicrosoftSignIn from './MicrosoftSignIn.vue';

const leaveTo = vi.hoisted(() => vi.fn());
vi.mock('../../../../base/frontend/lib/access', async (original) => ({
  ...(await original<typeof import('../../../../base/frontend/lib/access')>()),
  leaveTo,
}));

const SIGN_IN = '/api/email_inbox/accounts/microsoft/sign-in';
const PAGE = 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize?state=s1';
const CONSENT = 'https://login.microsoftonline.com/organizations/v2.0/adminconsent?client_id=hub';

type Answer = [number, unknown] | (() => Promise<Response>);

async function setup(props: Record<string, unknown>, answer: Answer = [200, { url: PAGE }], locale: 'en' | 'es' = 'en') {
  const m = await mountInbox(MicrosoftSignIn, {
    props,
    locale,
    api: () => (typeof answer === 'function' ? answer() : Response.json(answer[1], { status: answer[0] })),
  });
  const button = () => m.find('email-inbox-microsoft-sign-in');
  const disabled = () => (button().element as HTMLElement & { disabled?: boolean }).disabled;
  const press = async () => {
    await button().trigger('click');
    await flush();
    await flush();
  };
  return { ...m, button, disabled, press };
}

describe('MicrosoftSignIn', () => {
  beforeEach(() => {
    leaveTo.mockReset();
    sessionStorage.clear();
  });

  it('is Microsoft’s logo with its words, and says which accounts will do', async () => {
    const s = await setup({ address: 'ana@outlook.com', kind: 'personal' }, undefined, 'es');
    expect(s.button().text()).toBe('Iniciar sesión con Microsoft');
    const logo = s.button().find('img');
    expect([logo.attributes('alt'), logo.attributes('src')?.length]).toEqual(['', expect.any(Number)]);
    expect(s.find('email-inbox-microsoft').text()).toContain(
      'Vale una cuenta profesional o educativa o una cuenta personal de Microsoft.',
    );
  });

  it('says nothing of administrators nor shared mailboxes to a personal account', async () => {
    const s = await setup({ address: 'ana@outlook.com', kind: 'personal' });
    expect(s.find('email-inbox-microsoft-approval').exists()).toBe(false);
    expect(s.find('email-inbox-microsoft-shared').exists()).toBe(false);
  });

  it('tells a work account an administrator may have to approve, with the link to copy, and how a shared mailbox signs in', async () => {
    const s = await setup({ address: 'citas@salon.example', kind: 'work', adminConsentUrl: CONSENT });
    expect(s.find('email-inbox-microsoft-approval').text()).toContain('send this link to whoever manages it');
    expect(prop(s.wrapper.findComponent(CopyField as unknown as Component), 'value')).toBe(CONSENT);
    expect(s.find('email-inbox-microsoft-shared').text()).toBe(
      'For a shared mailbox (citas@, info@), sign in with the account of a person who has “Full access” and “Send as” on it.',
    );
  });

  it('asks the Hub for Microsoft’s page, remembers the address and leaves for it', async () => {
    const s = await setup({ address: 'citas@salon.example', kind: 'work', adminConsentUrl: CONSENT });
    await s.press();
    expect(s.sent().map((call) => [call.path, call.body])).toEqual([[SIGN_IN, { address: 'citas@salon.example' }]]);
    expect(JSON.parse(sessionStorage.getItem('email_inbox.microsoft') ?? 'null')).toEqual({ address: 'citas@salon.example' });
    expect(leaveTo).toHaveBeenCalledWith(PAGE);
  });

  it('signs an account in again by its id', async () => {
    const s = await setup({ address: 'citas@salon.example', accountId: 'acc1', kind: 'work', adminConsentUrl: CONSENT });
    await s.press();
    expect(s.sent().map((call) => call.body)).toEqual([{ account_id: 'acc1' }]);
    expect(JSON.parse(sessionStorage.getItem('email_inbox.microsoft') ?? 'null')).toEqual({
      address: 'citas@salon.example',
      accountId: 'acc1',
    });
  });

  it('is busy while the Hub answers, and stays so while the page leaves', async () => {
    let answer: (response: Response) => void = () => undefined;
    const s = await setup({ address: 'ana@outlook.com', kind: 'personal' }, () => new Promise((resolve) => (answer = resolve)));
    await s.press();
    expect(s.disabled()).toBe(true);
    expect(s.button().find('ion-spinner').exists()).toBe(true);
    answer(Response.json({ url: PAGE }));
    await flush();
    await flush();
    expect(s.disabled()).toBe(true);
    expect(leaveTo).toHaveBeenCalledOnce();
  });

  it('says why the Hub refused, and lets it be pressed again', async () => {
    const refused = { error: { code: 'email_inbox.demo', message: 'A demo connects no email account.' } };
    const s = await setup({ address: 'ana@outlook.com', kind: 'personal' }, [409, refused]);
    await s.press();
    expect(s.find('email-inbox-microsoft-error').text()).toBe('A demo connects no email account.');
    expect(s.disabled()).toBe(false);
    expect(leaveTo).not.toHaveBeenCalled();
  });
});
