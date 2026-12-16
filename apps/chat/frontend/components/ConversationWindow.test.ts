// ConversationWindow (CHAT-F03): the window over the list of the conversations' screen with the conversation the address
// names, as the team answers it: titled with the customer, «Copy link» beside its close button, the whole screen on a
// phone, and only its close button to leave it (no «Close» at its foot, under the box). Each conversation is a piece of
// its own, so nothing of one stays in the next.
import { FormModal } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { mountTeam } from '../__tests__/mount-chat';
import { CONVERSATION, conversationRow, message } from '../__tests__/team';
import ConversationWindow from './ConversationWindow.vue';
import TeamConversation from './TeamConversation.vue';

const OTHER = '01a16000-0000-7000-8000-0000000000c2';

async function setup(conversationId = CONVERSATION) {
  const s = await mountTeam(ConversationWindow, { props: { conversationId } });
  if (conversationId) await s.live();
  const modal = () => s.wrapper.findComponent(FormModal);
  return { ...s, modal };
}

describe('ConversationWindow', () => {
  it('is open while the address names a conversation, titled «Chat» until it arrives, then with the customer', async () => {
    const s = await setup();
    expect(s.modal().props()).toMatchObject({ open: true, title: 'Chat', size: 'lg', readonly: true, phoneLayout: 'fullscreen', copyLink: true });
    await s.result('chat.conversation.get', conversationRow());
    expect(s.modal().props('title')).toBe('Carmen Ruiz');
    expect(s.wrapper.findComponent(TeamConversation).props('conversationId')).toBe(CONVERSATION);
  });

  it('closed, it shows no conversation', async () => {
    const s = await setup('');
    expect(s.modal().props('open')).toBe(false);
    expect(s.wrapper.findComponent(TeamConversation).exists()).toBe(false);
  });

  it('its close button asks to close it', async () => {
    const s = await setup();
    s.modal().vm.$emit('update:open', false);
    expect(s.wrapper.emitted('close')).toHaveLength(1);
  });

  it('has no «Close» at its foot, under the box: its close button is at the top', async () => {
    const s = await setup();
    expect(s.find('chat-window-done').exists()).toBe(false);
  });

  it('another conversation is a new piece, and the title waits for its own customer', async () => {
    const s = await setup();
    await s.result('chat.conversation.get', conversationRow());
    await s.result('chat.message.list', { messages: [message('m1')], has_more: false });
    const first = s.wrapper.findComponent(TeamConversation).vm;
    await s.wrapper.setProps({ conversationId: OTHER });
    expect(s.wrapper.findComponent(TeamConversation).vm).not.toBe(first);
    expect(s.modal().props('title')).toBe('Chat');
  });
});
