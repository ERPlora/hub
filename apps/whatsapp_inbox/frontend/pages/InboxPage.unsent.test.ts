// A reply or a note half written (WHATSAPP_INBOX-F32, F36) stays in its conversation while the person is in the inbox:
// opening another one or closing the panel keeps it. Leaving the inbox asks the common «Discard changes?».
import { AppPage, unsavedOn } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { itReleasesOnLeave } from '../../../../base/frontend/__tests__/page-view';
import { itKeepsWhatIsTypedWhileSaving } from '../../../../base/frontend/__tests__/typed-while-saving';
import { type Control, conversation } from '../__tests__/composer';
import { click, errorFrame, flush, ionValue, mountInbox, settle } from '../__tests__/mount-inbox';
import ConversationPanel from '../components/ConversationPanel.vue';
import InboxPage from './InboxPage.vue';

const INBOX = '/whatsapp_inbox/inbox';
const DETAIL = 'whatsapp_inbox.conversation.detail';

async function inbox() {
  const m = await mountInbox(InboxPage, { path: `${INBOX}?conversation=c1` });
  await m.live();
  const shows = async (id: string) => {
    await m.result(DETAIL, conversation({ id, window_expires_at: '2099-10-16T09:50:00Z' }));
    await settle();
  };
  await shows('c1');
  const text = () => m.inDoc('whatsapp-inbox-composer-text') as Control;
  const open = async (id: string) => {
    await m.router.push(`${INBOX}?conversation=${id}`);
    await settle();
    await shows(id);
  };
  const holds = () => unsavedOn(m.wrapper.findComponent(AppPage).element);
  return { ...m, text, open, shows, holds };
}

describe('InboxPage: what is written and not sent', () => {
  it('stays in its conversation when another one is opened, and holds the screen meanwhile', async () => {
    const s = await inbox();
    expect(s.holds()).toBe(false);
    await ionValue(s.text(), 'Sí, a las 10', 'ionInput');
    await s.open('c2');
    expect(s.text().value).toBe('');
    expect(s.holds(), 'the one left behind still holds it').toBe(true);
    await s.open('c1');
    expect(s.text().value).toBe('Sí, a las 10');
  });

  it('stays when the panel is closed, with its button or with Back', async () => {
    const s = await inbox();
    await ionValue(s.text(), 'Sí, a las 10', 'ionInput');
    await click(s.inDoc('whatsapp-inbox-detail-close'));
    await settle();
    expect(s.wrapper.findComponent(ConversationPanel).exists()).toBe(false);
    expect(s.holds()).toBe(true);
    await s.open('c1');
    expect(s.text().value).toBe('Sí, a las 10');
  });

  it('nothing holds the screen once it was sent', async () => {
    const s = await inbox();
    await ionValue(s.text(), 'Sí, a las 10', 'ionInput');
    s.answer(201, { id: 'm1', status: 'queued' });
    await click(s.inDoc('whatsapp-inbox-composer-send'));
    await flush();
    expect(s.text().value).toBe('');
    expect(s.holds()).toBe(false);
  });

  it.each([
    ['erased here', async (s: Awaited<ReturnType<typeof inbox>>) => s.wrapper.findComponent(ConversationPanel).vm.$emit('erased')],
    [
      'gone meanwhile',
      async (s: Awaited<ReturnType<typeof inbox>>) => s.net.lastStream().push(errorFrame(s.subId(DETAIL), 'whatsapp_inbox.conversation_not_found')),
    ],
  ])('a conversation %s no longer holds the screen: there is nobody to send it to', async (_, goes) => {
    const s = await inbox();
    await ionValue(s.text(), 'Sí, a las 10', 'ionInput');
    expect(s.holds()).toBe(true);
    await goes(s);
    await settle();
    expect(s.holds()).toBe(false);
  });

  it('a conversation that only fails to load keeps what was written', async () => {
    const s = await inbox();
    await ionValue(s.text(), 'Sí, a las 10', 'ionInput');
    s.net.lastStream().push(errorFrame(s.subId(DETAIL), 'service_unavailable'));
    await settle();
    expect(s.holds()).toBe(true);
  });

  // The box of the conversation whose reply is on its way is locked: what can be typed meanwhile is in another one.
  itKeepsWhatIsTypedWhileSaving(async () => {
    const s = await inbox();
    await ionValue(s.text(), 'Sí, a las 10', 'ionInput');
    return {
      wrapper: s.wrapper,
      net: s.net,
      answer: { id: 'm1', status: 'queued' },
      save: () => click(s.inDoc('whatsapp-inbox-composer-send')),
      type: async () => {
        await s.open('c2');
        await ionValue(s.text(), 'Son 40 €', 'ionInput');
      },
      shown: () => s.text().value,
      typed: 'Son 40 €',
    };
  }, 'a reply written in another conversation while one is being sent stays, still unsent');

  itReleasesOnLeave(async () => {
    const s = await inbox();
    return {
      wrapper: s.wrapper,
      router: s.router,
      change: () => ionValue(s.text(), 'Sí, a las 10', 'ionInput'),
      shown: () => s.text().value,
      returned: () => s.shows('c1'),
    };
  });
});
