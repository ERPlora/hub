// ConversationWindow (CHAT-F03, CHAT-F21): the team's window of the chat, with a conversation as the team answers it:
// titled with the customer, the whole screen on a phone, and only its close button to leave it (no «Close» at its foot,
// under the box). Over the conversations' screen it shows the conversation the address names, with «Copy link» beside
// its close button; the topbar's window shows its slot (the conversations) until one is picked, and then «Back» to them.
// Each conversation is a piece of its own, so nothing of one stays in the next.
import { FormModal } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { iconOnly, iconOnlyNamed } from '../../../../base/frontend/__tests__/icon-only';
import { useUnsentWriting } from '../../../../base/frontend/lib/unsent-writing';
import { mountTeam } from '../__tests__/mount-chat';
import { CONVERSATION, conversationRow, message } from '../__tests__/team';
import { chatWriting } from '../lib/writing';
import ConversationWindow from './ConversationWindow.vue';
import TeamConversation from './TeamConversation.vue';

const OTHER = '01a16000-0000-7000-8000-0000000000c2';

async function setup(conversationId = CONVERSATION, props: Record<string, unknown> = { copyLink: true }) {
  const s = await mountTeam(ConversationWindow, { props: { open: !!conversationId, conversationId, unsent: useUnsentWriting(chatWriting), ...props } });
  if (conversationId) await s.live();
  const modal = () => s.wrapper.findComponent(FormModal);
  return { ...s, modal };
}

/** The topbar's window: the conversations in its slot until one is picked. */
async function withList(conversationId = '', locale: 'en' | 'es' = 'en') {
  const unsent = useUnsentWriting(chatWriting);
  const Host = defineComponent(() => () =>
    h(ConversationWindow, { open: true, conversationId, unsent, testid: 'chat-bar-window' }, () => h('p', { 'data-testid': 'the-list' }, 'List')),
  );
  const s = await mountTeam(Host, { locale });
  if (conversationId) await s.live();
  const modal = () => s.wrapper.findComponent(FormModal);
  return { ...s, modal, window: () => s.wrapper.findComponent(ConversationWindow) };
}

describe('ConversationWindow', () => {
  it('is open with a conversation, titled «Chat» until it arrives, then with the customer', async () => {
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

  it('copies its link only where it is asked to: the topbar’s window has no address of its own', async () => {
    expect((await setup(CONVERSATION, {})).modal().props('copyLink')).toBe(false);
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

describe('ConversationWindow with the conversations in its slot (the topbar’s window)', () => {
  it('shows them, titled «Chat», until one is picked', async () => {
    const s = await withList();
    expect(s.modal().props()).toMatchObject({ open: true, title: 'Chat', phoneLayout: 'fullscreen', copyLink: false });
    expect(s.find('the-list').exists()).toBe(true);
    // On a phone a table grows with its page: this box is that page, where Ionic's infinite scroll loads the next rows.
    expect(s.find('chat-bar-window-list').classes()).toContain('ion-content-scroll-host');
    expect(s.find('chat-bar-window-list').find('[data-testid=the-list]').exists()).toBe(true);
    expect(s.wrapper.findComponent(TeamConversation).exists()).toBe(false);
    expect(s.find('chat-bar-window-back').exists()).toBe(false);
  });

  it('with one picked, shows it instead, with «Back», which asks to go back to them', async () => {
    const s = await withList(CONVERSATION);
    await s.result('chat.conversation.get', conversationRow());
    expect(s.find('the-list').exists()).toBe(false);
    expect(s.wrapper.findComponent(TeamConversation).props('conversationId')).toBe(CONVERSATION);
    expect(s.modal().props('title')).toBe('Carmen Ruiz');
    expect(iconOnly(s.find('chat-bar-window-back'))).toEqual(iconOnlyNamed('Back to the conversations'));
    await s.find('chat-bar-window-back').trigger('click');
    expect(s.window().emitted('back')).toHaveLength(1);
  });

  it('says «Back» in Spanish', async () => {
    const s = await withList(CONVERSATION, 'es');
    expect(iconOnly(s.find('chat-bar-window-back')).name).toBe('Volver a las conversaciones');
  });

  it('over the screen, with no slot, there is no «Back»: its close button leaves it', async () => {
    const s = await setup();
    expect(s.find('chat-window-back').exists()).toBe(false);
  });
});
