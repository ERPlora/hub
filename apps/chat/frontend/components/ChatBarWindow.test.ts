// ChatBarWindow (CHAT-F14, CHAT-F21): the topbar's chat window, which lives beside the pane in the chat's piece of every
// screen. Open while the address of the screen in view says so (`?chat=`, which the bar's button, the bell and the
// device's notice put there), it shows the conversations, the newest message first, over that screen, or the one the
// address names; a row opens its conversation as the team answers it, with «Back» to the list; closing it leaves the
// screen as it was. Leaving the screen (the customer's card) closes it. What is written in a conversation stays while the
// Hub is open, and the browser asks before the page goes with it.
import { describe, expect, it } from 'vitest';

import { flush, mountTeam, settle } from '../__tests__/mount-chat';
import { CONVERSATION, conversationRow } from '../__tests__/team';
import ChatBarWindow from './ChatBarWindow.vue';
import ConversationsTable from './ConversationsTable.vue';
import ConversationWindow from './ConversationWindow.vue';
import TeamConversation from './TeamConversation.vue';

const LIST = 'chat.conversation.list';
const PAGE = { rows: [conversationRow({ unread: true })], total: 1, limit: 50, offset: 0 };
const TILL = '/sale/pos?tab=open';

async function setup() {
  const s = await mountTeam(ChatBarWindow, { path: TILL });
  const window = () => s.wrapper.findComponent(ConversationWindow);
  const list = () => s.wrapper.findComponent(ConversationsTable);
  const at = async (address: string) => {
    await s.router.push(address);
    await flush();
  };
  return { ...s, window, list, at };
}

async function opened() {
  const s = await setup();
  await s.at(`${TILL}&chat=`);
  await s.live();
  await s.result(LIST, PAGE);
  return s;
}

describe('ChatBarWindow', () => {
  it('is closed, and follows no conversation, until the address of the screen in view opens it', async () => {
    const s = await setup();
    expect(s.window().props()).toMatchObject({ open: false, conversationId: '', testid: 'chat-bar-window', copyLink: false });
    expect(s.params(LIST)).toEqual([]);
    await s.at(`${TILL}&chat=`);
    await s.live();
    expect(s.window().props('open')).toBe(true);
    expect(s.list().props('inWindow')).toBe(true);
    expect(s.params(LIST)).toEqual([{ limit: 50, offset: 0 }]);
  });

  it('keeps the list in a box of its own that scrolls, where a phone loads the next rows at its end', async () => {
    const s = await opened();
    expect(s.find('chat-bar-window-list').classes()).toContain('ion-content-scroll-host');
  });

  it('a row opens its conversation; «Back» returns to the list', async () => {
    const s = await opened();
    s.list().vm.$emit('open', CONVERSATION);
    await flush();
    expect(s.router.currentRoute.value.query.chat).toBe(CONVERSATION);
    expect(s.window().props('conversationId')).toBe(CONVERSATION);
    expect(s.wrapper.findComponent(TeamConversation).exists()).toBe(true);
    s.window().vm.$emit('back');
    await flush();
    expect(s.window().props('conversationId')).toBe('');
    expect(s.list().exists()).toBe(true);
  });

  it('opens straight on the conversation the address names, as a device’s notice asks', async () => {
    const s = await setup();
    await s.at(`${TILL}&chat=${CONVERSATION}`);
    expect(s.window().props()).toMatchObject({ open: true, conversationId: CONVERSATION });
    expect(s.wrapper.findComponent(TeamConversation).exists()).toBe(true);
  });

  it('closing it leaves the screen as it was, and it opens again on the list', async () => {
    const s = await opened();
    s.list().vm.$emit('open', CONVERSATION);
    await flush();
    s.window().vm.$emit('close');
    await flush();
    expect(s.window().props('open')).toBe(false);
    expect(s.router.currentRoute.value.fullPath).toBe(TILL);
    await s.at(`${TILL}&chat=`);
    expect(s.window().props()).toMatchObject({ open: true, conversationId: '' });
  });

  it('closes as the person leaves the screen (the customer’s card), not as the screen writes its own address', async () => {
    const s = await opened();
    await s.router.replace('/sale/pos?tab=closed&chat=');
    await flush();
    expect(s.window().props('open')).toBe(true);
    await s.at('/customer/customers/1');
    expect(s.window().props('open')).toBe(false);
  });

  it('what is written in a conversation stays through «Back» to the list and closing the window', async () => {
    const s = await opened();
    const box = () => s.inDoc('support-chat-input') as HTMLElement & { value: string };
    s.list().vm.$emit('open', CONVERSATION);
    await flush();
    box().dispatchEvent(new CustomEvent('ionInput', { detail: { value: 'Sí, a las 10' } }));
    await settle();
    s.window().vm.$emit('back');
    await flush();
    s.list().vm.$emit('open', CONVERSATION);
    await flush();
    expect(box().value).toBe('Sí, a las 10');
    s.window().vm.$emit('close');
    await flush();
    await s.at(`${TILL}&chat=${CONVERSATION}`);
    expect(box().value).toBe('Sí, a las 10');
  });

  it('the browser asks before the page goes while something is written, and not otherwise', async () => {
    const s = await setup();
    await s.at(`${TILL}&chat=${CONVERSATION}`);
    const leave = () => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(leave()).toBe(false);
    s.inDoc('support-chat-input')!.dispatchEvent(new CustomEvent('ionInput', { detail: { value: 'Sí, a las 10' } }));
    await settle();
    expect(leave()).toBe(true);
  });
});
