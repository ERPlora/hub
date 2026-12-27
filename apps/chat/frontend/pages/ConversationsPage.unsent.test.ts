// An answer half written to a customer (CHAT-F08) stays in its conversation while the person is on Conversations:
// closing the conversation's window or opening another one keeps it, with its files. Leaving the screen asks the common
// «Discard changes?».
import { AppPage, unsavedOn } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { itReleasesOnLeave } from '../../../../base/frontend/__tests__/page-view';
import { click, errorFrame, flush, settle } from '../__tests__/mount-chat';
import { CONVERSATION, conversationRow, message, mountConversations } from '../__tests__/team';
import ConversationWindow from '../components/ConversationWindow.vue';
import ConversationsPage from './ConversationsPage.vue';

const PATH = '/chat/conversations';
const GET = 'chat.conversation.get';
const MESSAGES = 'chat.message.list';
const SEND = '/api/chat/messages/send';
const OTHER = '01a16000-0000-7000-8000-0000000000c2';

type Box = HTMLElement & { value: string };

async function conversations() {
  const s = await mountConversations(ConversationsPage, { path: `${PATH}?conversation=${CONVERSATION}` });
  const shows = async (id: string) => {
    await s.result(GET, conversationRow({ id }));
    await s.result(MESSAGES, { messages: [message('m1')], has_more: false });
  };
  await shows(CONVERSATION);
  const box = () => s.inDoc('support-chat-input') as Box;
  const write = async (text: string) => {
    box().dispatchEvent(new CustomEvent('ionInput', { detail: { value: text } }));
    await settle();
  };
  const attach = async (...files: File[]) => {
    const picker = s.inDoc('support-chat-attach-input') as HTMLInputElement;
    Object.defineProperty(picker, 'files', { value: files, configurable: true });
    picker.dispatchEvent(new Event('change'));
    await settle();
  };
  const files = () => s.wrapper.findAll('.support-chat-composer__name').map((name) => name.text());
  const open = async (id: string) => {
    await s.router.push(`${PATH}?conversation=${id}`);
    await settle();
    await s.reopen();
    await shows(id);
  };
  const close = async () => {
    s.wrapper.findComponent(ConversationWindow).vm.$emit('close');
    await settle();
  };
  const send = async () => {
    await click(s.inDoc('support-chat-send'));
    await settle();
  };
  const holds = () => unsavedOn(s.wrapper.findComponent(AppPage).element);
  return { ...s, shows, box, write, attach, files, open, close, send, holds };
}

describe('ConversationsPage: what is written and not sent', () => {
  it('stays, with its files, when the conversation’s window is closed, and holds the screen meanwhile', async () => {
    const s = await conversations();
    expect(s.holds()).toBe(false);
    await s.write('Sí, a las 10');
    await s.attach(new File(['x'], 'carta.pdf', { type: 'application/pdf' }));
    await s.close();
    expect(s.wrapper.findComponent(ConversationWindow).props('conversationId')).toBe('');
    expect(s.holds()).toBe(true);
    await s.open(CONVERSATION);
    expect([s.box().value, s.files()]).toEqual(['Sí, a las 10', ['carta.pdf']]);
  });

  it('stays in its conversation when another one is opened, which starts blank', async () => {
    const s = await conversations();
    await s.write('Sí, a las 10');
    await s.open(OTHER);
    expect(s.box().value).toBe('');
    expect(s.holds(), 'the one left behind still holds it').toBe(true);
    await s.open(CONVERSATION);
    expect(s.box().value).toBe('Sí, a las 10');
  });

  it('nothing holds the screen once it was sent', async () => {
    const s = await conversations();
    s.answerBy({ [SEND]: [200, message('m2', { author: 'agent', text: 'Sí, a las 10' })] });
    await s.write('Sí, a las 10');
    await s.send();
    expect([s.box().value, s.holds()]).toEqual(['', false]);
  });

  it('sent again after the window was closed and opened, it goes with the same key: never twice', async () => {
    const s = await conversations();
    s.answerBy({ [SEND]: [503, { error: { code: 'service_unavailable', message: 'Try again.' } }] });
    await s.write('Sí, a las 10');
    await s.send();
    await s.close();
    await s.open(CONVERSATION);
    await s.send();
    const keys = s.sent().filter((call) => call.path === SEND).map((call) => (call.body as { client_key: string }).client_key);
    expect(keys).toHaveLength(2);
    expect(keys[1]).toBe(keys[0]);
  });

  it('a conversation that is no more no longer holds the screen: there is nobody to send it to', async () => {
    const s = await conversations();
    await s.write('Sí, a las 10');
    s.net.lastStream().push(errorFrame(s.subId(GET), 'chat.conversation_not_found'));
    await flush();
    expect(s.holds()).toBe(false);
  });

  itReleasesOnLeave(async () => {
    const s = await conversations();
    return {
      wrapper: s.wrapper,
      router: s.router,
      change: () => s.write('Sí, a las 10'),
      shown: () => s.box().value,
    };
  });
});
