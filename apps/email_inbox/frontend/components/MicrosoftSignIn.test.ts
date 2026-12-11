// «Sign in with Microsoft» (EMAIL_INBOX-F23, F03): Microsoft's logo with its words and nothing more, until Microsoft
// asks for an administrator's approval: then why, and a button that copies the approval link for the administrator.
import { toastError, toastSuccess } from '@erplora/ui/shell';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { flush, leaving as leaveTo, mountInbox } from '../__tests__/mount-inbox';
import MicrosoftSignIn from './MicrosoftSignIn.vue';

const PAGE = 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize?state=s1';
const CONSENT = 'https://login.microsoftonline.com/organizations/v2.0/adminconsent?client_id=hub';
const ASKS_APPROVAL = 'Your organization asks an administrator of its Microsoft 365 to approve ERPlora.';

type Answer = [number, unknown] | (() => Promise<Response>);

async function setup(props: Record<string, unknown>, answer: Answer = [200, { url: PAGE, admin_consent_url: CONSENT }], locale: 'en' | 'es' = 'en') {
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

function clipboard(write: (text: string) => Promise<void>) {
  const writeText = vi.fn(write);
  vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
  return writeText;
}

describe('MicrosoftSignIn', () => {
  beforeEach(() => {
    leaveTo.mockReset();
    sessionStorage.clear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('is Microsoft’s logo with its words, and nothing else', async () => {
    const s = await setup({ address: 'ana@hotmail.es', adminConsentUrl: CONSENT }, undefined, 'es');
    expect(s.button().text()).toBe('Iniciar sesión con Microsoft');
    const logo = s.button().find('img');
    expect([logo.attributes('alt'), logo.attributes('src')?.length]).toEqual(['', expect.any(Number)]);
    expect(s.find('email-inbox-microsoft').text()).toBe('Iniciar sesión con Microsoft');
  });

  it('asks the Hub for Microsoft’s page for the address and leaves for it', async () => {
    const s = await setup({ address: 'citas@salon.example' });
    await s.press();
    expect([s.sent()[0]?.body, leaveTo.mock.calls]).toEqual([{ address: 'citas@salon.example' }, [[PAGE]]]);
  });

  it('signs an account in again by its id', async () => {
    const s = await setup({ address: 'citas@salon.example', accountId: 'acc1' });
    await s.press();
    expect([s.sent()[0]?.body, leaveTo.mock.calls]).toEqual([{ account_id: 'acc1' }, [[PAGE]]]);
  });

  it('is off, with a spinner in place of the logo, while the Hub answers', async () => {
    const s = await setup({ address: 'ana@outlook.com' }, () => new Promise<Response>(() => undefined));
    await s.press();
    expect([s.disabled(), s.button().find('ion-spinner').exists(), s.button().find('img').exists()]).toEqual([true, true, false]);
  });

  it('says why the Hub refused, and lets it be pressed again', async () => {
    const refused = { error: { code: 'email_inbox.demo', message: 'A demo connects no email account.' } };
    const s = await setup({ address: 'ana@outlook.com' }, [409, refused]);
    await s.press();
    expect(s.find('email-inbox-microsoft-error').text()).toBe('A demo connects no email account.');
    expect(s.disabled()).toBe(false);
    expect(leaveTo).not.toHaveBeenCalled();
  });

  it('once Microsoft asks for an administrator, says so with a button that copies the link, never the link itself', async () => {
    const writeText = clipboard(async () => undefined);
    const s = await setup({ address: 'citas@salon.example', adminConsentUrl: CONSENT, approvalMessage: ASKS_APPROVAL });
    const notice = s.find('email-inbox-microsoft-approval');
    expect(notice.text()).toContain(ASKS_APPROVAL);
    expect(notice.text()).not.toContain('adminconsent');
    const copy = s.find('email-inbox-microsoft-copy-consent');
    expect(copy.text()).toBe('Copy link for the administrator');
    await copy.trigger('click');
    await flush();
    expect(writeText).toHaveBeenCalledWith(CONSENT);
    expect(vi.mocked(toastSuccess)).toHaveBeenCalledWith('Link copied.');
  });

  it('says when the link could not be copied', async () => {
    clipboard(() => Promise.reject(new Error('denied')));
    const s = await setup({ address: 'citas@salon.example', adminConsentUrl: CONSENT, approvalMessage: ASKS_APPROVAL });
    await s.find('email-inbox-microsoft-copy-consent').trigger('click');
    await flush();
    expect(vi.mocked(toastError)).toHaveBeenCalledWith('The link could not be copied.');
  });

  it('shows no administrator notice before Microsoft asks for one', async () => {
    const s = await setup({ address: 'citas@salon.example', adminConsentUrl: CONSENT });
    expect(s.find('email-inbox-microsoft-approval').exists()).toBe(false);
  });
});
