// The top of a conversation (EMAIL_INBOX-F07, F09): the contact, their address (only to whoever sees the
// customers' contact details: the server sends it empty otherwise), the account, and its «⋮» with «Move to Other» or
// «Move to Important» for whoever may answer.
import { describe, expect, it } from 'vitest';

import { click, conversation, mountInbox, READER, words } from '../__tests__/mount-inbox';
import ConversationHead from './ConversationHead.vue';
import MoveMenu from './MoveMenu.vue';

describe('ConversationHead', () => {
  it('names the contact, their address and the account', async () => {
    const { find } = await mountInbox(ConversationHead, { props: { conversation: conversation() } });
    expect(words(find('email-inbox-head-contact').element)).toBe('Carmen Ruiz carmen@correo.example');
    expect(words(find('email-inbox-head-account').element)).toBe('citas@salon.example');
  });

  it('leaves the address out when the server does not give it', async () => {
    const { find } = await mountInbox(ConversationHead, {
      props: { conversation: conversation({ contact_address: null, display_name: 'c•••@correo.example' }) },
    });
    expect(words(find('email-inbox-head-contact').element)).toBe('c•••@correo.example');
  });

  it('hands up a move, and offers none to whoever only reads', async () => {
    const { wrapper } = await mountInbox(ConversationHead, { props: { conversation: conversation() } });
    wrapper.findComponent(MoveMenu).vm.$emit('move', { view: 'other', always: false });
    expect(wrapper.emitted('move')).toEqual([[{ view: 'other', always: false }]]);
    const reader = await mountInbox(ConversationHead, { props: { conversation: conversation() }, session: READER });
    expect(reader.wrapper.findComponent(MoveMenu).exists()).toBe(false);
  });

  it('answers, answers all and forwards its last email from its top, for whoever may answer', async () => {
    const { wrapper, find } = await mountInbox(ConversationHead, { props: { conversation: conversation() } });
    await click(find('email-inbox-head-reply-all').element);
    await click(find('email-inbox-head-forward').element);
    expect(wrapper.emitted('answer')).toEqual([['replyAll'], ['forward']]);
    expect(find('email-inbox-head-more').exists()).toBe(false);
    const reader = await mountInbox(ConversationHead, { props: { conversation: conversation() }, session: READER });
    expect(reader.find('email-inbox-head-reply').exists()).toBe(false);
  });
});
