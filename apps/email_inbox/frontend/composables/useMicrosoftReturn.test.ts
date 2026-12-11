// Coming back from Microsoft's page to Settings (EMAIL_INBOX-F23, F03): Microsoft's answer arrives in `microsoft_*`
// parameters, which leave the address at once; it is handed to the Hub once, with what the page remembered before
// leaving (the address, the account signed in again); then the account, or why it was refused.
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { flush, mountInbox } from '../__tests__/mount-inbox';
import { rememberAttempt, useMicrosoftReturn } from './useMicrosoftReturn';

let captured: ReturnType<typeof useMicrosoftReturn> | undefined;

const Host = defineComponent({
  setup() {
    captured = useMicrosoftReturn();
    return () => h('div');
  },
});

const CONNECT = '/api/email_inbox/accounts/microsoft/connect';
const CONNECTED = { id: 'acc1', address: 'citas@salon.example', status: 'importing', reconnected: false };

async function comeBack(query: string, answer: [number, unknown] = [200, CONNECTED]) {
  const m = await mountInbox(Host, {
    path: `/email_inbox/settings${query}`,
    api: () => Response.json(answer[1], { status: answer[0] }),
  });
  await flush();
  await flush();
  return { ...m, it: captured! };
}

describe('useMicrosoftReturn', () => {
  it('does nothing on Settings opened without an answer of Microsoft', async () => {
    sessionStorage.clear();
    const m = await comeBack('?page=2');
    expect(m.sent()).toEqual([]);
    expect(m.it.back.value).toBeNull();
  });

  it('hands Microsoft’s code to the Hub once, takes it off the address and keeps the rest of it', async () => {
    rememberAttempt({ address: 'citas@salon.example' });
    const m = await comeBack('?page=2&microsoft_state=s1&microsoft_code=c1');
    expect(m.sent().map((call) => [call.path, call.body])).toEqual([[CONNECT, { state: 's1', code: 'c1' }]]);
    expect(m.router.currentRoute.value.query).toEqual({ page: '2' });
    expect(m.it.back.value).toEqual({
      state: 'connected',
      attempt: { address: 'citas@salon.example' },
      account: CONNECTED,
      failure: null,
    });
    expect(sessionStorage.getItem('email_inbox.microsoft')).toBeNull();
  });

  it('says it is connecting while the Hub asks Microsoft', async () => {
    let answer: (response: Response) => void = () => undefined;
    const m = await mountInbox(Host, {
      path: '/email_inbox/settings?microsoft_state=s1&microsoft_code=c1',
      api: () => new Promise((resolve) => (answer = resolve)),
    });
    await flush();
    expect(captured!.back.value?.state).toBe('connecting');
    answer(Response.json(CONNECTED));
    await flush();
    await flush();
    expect(captured!.back.value?.state).toBe('connected');
    expect(m.sent()).toHaveLength(1);
  });

  it('hands Microsoft’s refusal over and gives back why the Hub refused, with the account to sign in again', async () => {
    rememberAttempt({ address: 'citas@salon.example', accountId: 'acc1' });
    const refused = { error: { code: 'email_inbox.microsoft_denied', message: 'Permission was not given.' } };
    const m = await comeBack('?microsoft_state=s1&microsoft_error=access_denied&microsoft_error_description=No', [409, refused]);
    expect(m.sent().map((call) => call.body)).toEqual([{ state: 's1', error: 'access_denied', error_description: 'No' }]);
    expect(m.it.back.value).toMatchObject({
      state: 'failed',
      attempt: { address: 'citas@salon.example', accountId: 'acc1' },
      account: null,
      failure: { code: 'email_inbox.microsoft_denied', message: 'Permission was not given.' },
    });
  });

  it('forgets the answer once the window is done with it', async () => {
    const m = await comeBack('?microsoft_state=s1&microsoft_code=c1');
    m.it.done();
    expect(m.it.back.value).toBeNull();
  });

  it('comes back without what the page remembered when the browser kept nothing', async () => {
    sessionStorage.clear();
    const m = await comeBack('?microsoft_state=s1&microsoft_code=c1');
    expect(m.it.back.value?.attempt).toBeNull();
  });
});
