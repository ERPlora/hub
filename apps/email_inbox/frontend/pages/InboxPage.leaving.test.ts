// Leaving a new email half written for another screen (EMAIL_INBOX-F24): Ionic keeps the inbox mounted under the screen
// opened over it, so «Saved in Drafts» is said as the page goes out of view, once, and not on the way back.
import { InboxComposer } from '@erplora/ui/components';
import { toastInfo } from '@erplora/ui/shell';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { pageEnters, pageLeft } from '../../../../base/frontend/__tests__/page-view';
import { draftOut } from '../__tests__/draft-out';
import { account, flush, mountInbox } from '../__tests__/mount-inbox';
import ComposePane from '../components/ComposePane.vue';
import EmailComposer from '../components/EmailComposer.vue';
import InboxPage from './InboxPage.vue';

const INBOX = '/email_inbox/inbox';
const DRAFT = '01a16000-0000-7000-8000-0000000000d1';

async function newEmail(save: () => Response = () => Response.json(draftOut({ id: DRAFT, conversation_id: null }))) {
  const m = await mountInbox(InboxPage, {
    path: `${INBOX}?compose=new`,
    api: ({ url }) => (url.includes('/drafts/save') ? save() : Response.json({ accounts: 1 })),
  });
  await m.live();
  await m.result('email_inbox.account.list', { rows: [account()] });
  const write = async (text: string) => {
    m.wrapper.findComponent(InboxComposer).vm.$emit('update:modelValue', text);
    await flush();
  };
  /** Another screen of the Hub opens over the inbox, which stays mounted under it. */
  const leave = async () => {
    await m.router.push('/tax/rates');
    pageLeft(m.wrapper);
    await flush();
  };
  const saves = () => m.sent().filter((call) => call.path === '/api/email_inbox/drafts/save');
  return { ...m, write, leave, saves };
}

const notices = () => vi.mocked(toastInfo).mock.calls;

describe('InboxPage: leaving a new email for another screen', () => {
  beforeEach(() => void vi.mocked(toastInfo).mockClear());

  it('says it is saved in Drafts as the page goes out of view, once it is kept', async () => {
    const m = await newEmail();
    await m.write('Dos cajas de naranjas');
    await m.leave();
    expect(m.saves()).toHaveLength(1);
    expect(notices()).toEqual([['Saved in Drafts']]);
    expect(m.router.currentRoute.value.path, 'the screen it was left for stays').toBe('/tax/rates');
  });

  it.each([
    ['before', true],
    ['after', false],
  ])('says nothing more on the way back to the list, on view %s its address is', async (_, enterFirst) => {
    const m = await newEmail();
    await m.write('Dos cajas de naranjas');
    await m.leave();
    expect(notices()).toHaveLength(1);
    if (enterFirst) pageEnters(m.wrapper);
    await m.router.push(INBOX);
    await flush();
    if (!enterFirst) pageEnters(m.wrapper);
    await flush();
    expect(m.wrapper.findComponent(ComposePane).exists()).toBe(false);
    expect(notices()).toHaveLength(1);
  });

  it('says it again when more was written after coming back to it', async () => {
    const m = await newEmail();
    await m.write('Dos cajas de naranjas');
    await m.leave();
    await m.router.push(`${INBOX}?compose=${DRAFT}`);
    pageEnters(m.wrapper);
    await flush();
    await m.leave();
    expect(notices()).toHaveLength(1);
    await m.router.push(`${INBOX}?compose=${DRAFT}`);
    pageEnters(m.wrapper);
    await m.write('Tres cajas de naranjas');
    await m.leave();
    expect(m.saves()).toHaveLength(2);
    expect(notices()).toHaveLength(2);
  });

  it('says nothing of an email with nothing written, nor of the list', async () => {
    const m = await newEmail();
    await m.leave();
    await m.router.push(INBOX);
    pageEnters(m.wrapper);
    await flush();
    await m.leave();
    expect(notices()).toEqual([]);
  });

  it('says nothing of one on its way to being sent', async () => {
    const m = await newEmail();
    await m.write('Dos cajas de naranjas');
    m.wrapper.findComponent(EmailComposer).vm.$emit('sending', true);
    await m.leave();
    expect(notices()).toEqual([]);
  });

  it('does not say it is saved when the Hub refused to keep it', async () => {
    const m = await newEmail(() => Response.json({ code: 'invalid_payload', message: 'No' }, { status: 422 }));
    await m.write('Dos cajas de naranjas');
    await m.leave();
    expect(m.saves()).not.toHaveLength(0);
    expect(notices()).toEqual([]);
  });

  it('says nothing of one discarded on the way out because the Hub had not kept it', async () => {
    let refuses = true;
    const m = await newEmail(() =>
      refuses
        ? Response.json({ code: 'invalid_payload', message: 'No' }, { status: 422 })
        : Response.json(draftOut({ id: DRAFT, conversation_id: null })),
    );
    await m.write('Dos cajas de naranjas');
    await (m.wrapper.findComponent(ComposePane).vm as unknown as { flush: () => Promise<boolean> }).flush();
    await flush();
    refuses = false;
    await m.leave();
    expect(notices()).toEqual([]);
  });
});
