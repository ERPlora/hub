// Leaving for Microsoft's page (EMAIL_INBOX-F23, F03): the Hub gives the page for an address to connect, or for an
// account to sign in again; what it started for is remembered in this tab and the page leaves; busy from the press
// until it has left. A refusal is thrown to whoever pressed.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import { flush, mountInbox } from '../__tests__/mount-inbox';
import { useMicrosoftSignIn } from './useMicrosoftSignIn';

const leaveTo = vi.hoisted(() => vi.fn());
vi.mock('../../../../base/frontend/lib/access', async (original) => ({
  ...(await original<typeof import('../../../../base/frontend/lib/access')>()),
  leaveTo,
}));

const PAGE = 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize?state=s1';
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
    const s = await setup([200, { url: PAGE }]);
    await s.it.start({ address: 'citas@salon.example' });
    expect(s.sent().map((call) => [call.path, call.body])).toEqual([
      ['/api/email_inbox/accounts/microsoft/sign-in', { address: 'citas@salon.example' }],
    ]);
    expect(JSON.parse(sessionStorage.getItem('email_inbox.microsoft') ?? 'null')).toEqual({ address: 'citas@salon.example' });
    expect(leaveTo).toHaveBeenCalledWith(PAGE);
  });

  it('asks for the page of an account by its id, and remembers both', async () => {
    const s = await setup([200, { url: PAGE }]);
    await s.it.start({ address: 'citas@salon.example', accountId: 'acc1' });
    expect(s.sent().map((call) => call.body)).toEqual([{ account_id: 'acc1' }]);
    expect(JSON.parse(sessionStorage.getItem('email_inbox.microsoft') ?? 'null')).toEqual({
      address: 'citas@salon.example',
      accountId: 'acc1',
    });
  });

  it('is busy from the press, and stays so once it leaves', async () => {
    let answer: (response: Response) => void = () => undefined;
    const s = await setup(() => new Promise((resolve) => (answer = resolve)));
    const started = s.it.start({ address: 'ana@outlook.com' });
    await flush();
    expect(s.it.busy.value).toBe(true);
    answer(Response.json({ url: PAGE }));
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
