// Leaving for Microsoft's page (EMAIL_INBOX-F23, F03).
import { beforeEach, describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { flush, leaving as leaveTo, mountInbox } from '../__tests__/mount-inbox';
import { useMicrosoftSignIn } from './useMicrosoftSignIn';

const PAGE = 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize?state=s1';
const CONSENT = 'https://login.microsoftonline.com/organizations/v2.0/adminconsent?client_id=hub';
const ANSWER = { url: PAGE, admin_consent_url: CONSENT };
let captured: ReturnType<typeof useMicrosoftSignIn> | undefined;

const Host = defineComponent({
  setup() {
    captured = useMicrosoftSignIn();
    return () => h('div');
  },
});

async function setup(answer: [number, unknown] | (() => Promise<Response>)) {
  const m = await mountInbox(Host, {
    api: () => (typeof answer === 'function' ? answer() : Response.json(answer[1], { status: answer[0] })),
  });
  return { ...m, it: captured! };
}

describe('useMicrosoftSignIn', () => {
  beforeEach(() => {
    leaveTo.mockReset();
    sessionStorage.clear();
  });

  it('asks for the page of an address, remembers it and leaves', async () => {
    const s = await setup([200, ANSWER]);
    await s.it.start({ address: 'citas@salon.example' });
    expect(s.sent().map((call) => [call.path, call.body])).toEqual([
      ['/api/email_inbox/accounts/microsoft/sign-in', { address: 'citas@salon.example' }],
    ]);
    expect(JSON.parse(sessionStorage.getItem('email_inbox.microsoft') ?? 'null')).toEqual({
      address: 'citas@salon.example',
      adminConsentUrl: CONSENT,
    });
    expect(leaveTo).toHaveBeenCalledWith(PAGE);
  });

  it('asks for the page of an account by its id, and remembers both', async () => {
    const s = await setup([200, ANSWER]);
    await s.it.start({ address: 'citas@salon.example', accountId: 'acc1' });
    expect(s.sent().map((call) => call.body)).toEqual([{ account_id: 'acc1' }]);
    expect(JSON.parse(sessionStorage.getItem('email_inbox.microsoft') ?? 'null')).toEqual({
      address: 'citas@salon.example',
      accountId: 'acc1',
      adminConsentUrl: CONSENT,
    });
  });

  it('is busy from the press, and stays so once it leaves', async () => {
    let answer: (response: Response) => void = () => undefined;
    const s = await setup(() => new Promise((resolve) => (answer = resolve)));
    const started = s.it.start({ address: 'ana@outlook.com' });
    await flush();
    expect(s.it.busy.value).toBe(true);
    answer(Response.json(ANSWER));
    await started;
    expect(s.it.busy.value).toBe(true);
  });

  it('throws the refusal and is no longer busy', async () => {
    const refused = { error: { code: 'email_inbox.demo', message: 'A demo connects no email account.' } };
    const s = await setup([409, refused]);
    await expect(s.it.start({ address: 'ana@outlook.com' })).rejects.toMatchObject({ code: 'email_inbox.demo' });
    expect(s.it.busy.value).toBe(false);
    expect([leaveTo.mock.calls.length, sessionStorage.getItem('email_inbox.microsoft')]).toEqual([0, null]);
  });
});
