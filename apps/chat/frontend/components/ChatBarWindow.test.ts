// ChatBarWindow (CHAT-F21): the topbar's chat window, which lives beside the pane in the chat's piece of every screen, so
// it outlives the bar's «⋮». Asked for by the bar's button, it shows the conversations, the newest message first, over
// the screen in view; a row opens its conversation as the team answers it, with «Back» to the list; closing it leaves
// the screen as it was, and it opens again on the list. Leaving the screen (the customer's card) closes it.
import { describe, expect, it } from 'vitest';

import { flush, mountTeam } from '../__tests__/mount-chat';
import { CONVERSATION, conversationRow } from '../__tests__/team';
import { barWindowOpen, openBarWindow } from '../lib/bar-window';
import ChatBarWindow from './ChatBarWindow.vue';
import ConversationsTable from './ConversationsTable.vue';
import ConversationWindow from './ConversationWindow.vue';
import TeamConversation from './TeamConversation.vue';

const LIST = 'chat.conversation.list';
const PAGE = { rows: [conversationRow({ unread: true })], total: 1, limit: 50, offset: 0 };

async function setup() {
  barWindowOpen.value = false;
  const s = await mountTeam(ChatBarWindow, { path: '/sale/pos?tab=open' });
  const window = () => s.wrapper.findComponent(ConversationWindow);
  const list = () => s.wrapper.findComponent(ConversationsTable);
  return { ...s, window, list };
}

async function opened() {
  const s = await setup();
  openBarWindow();
  await flush();
  await s.live();
  await s.result(LIST, PAGE);
  return s;
}

describe('ChatBarWindow', () => {
  it('is closed, and follows no conversation, until the bar’s button asks for it', async () => {
    const s = await setup();
    expect(s.window().props()).toMatchObject({ open: false, conversationId: '', testid: 'chat-bar-window', copyLink: false });
    expect(s.params(LIST)).toEqual([]);
    openBarWindow();
    await flush();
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
    expect(s.window().props('conversationId')).toBe(CONVERSATION);
    expect(s.wrapper.findComponent(TeamConversation).exists()).toBe(true);
    s.window().vm.$emit('back');
    await flush();
    expect(s.window().props('conversationId')).toBe('');
    expect(s.list().exists()).toBe(true);
  });

  it('closing it leaves the screen as it was, and it opens again on the list', async () => {
    const s = await opened();
    s.list().vm.$emit('open', CONVERSATION);
    await flush();
    s.window().vm.$emit('close');
    await flush();
    expect(barWindowOpen.value).toBe(false);
    expect(s.router.currentRoute.value.fullPath).toBe('/sale/pos?tab=open');
    openBarWindow();
    await flush();
    expect(s.window().props('conversationId')).toBe('');
  });

  it('closes as the person leaves the screen (the customer’s card), not as the screen writes its own address', async () => {
    const s = await opened();
    await s.router.replace('/sale/pos?tab=closed');
    await flush();
    expect(barWindowOpen.value).toBe(true);
    await s.router.push('/customer/customers/1');
    await flush();
    expect(barWindowOpen.value).toBe(false);
  });
});
