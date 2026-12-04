// A conversation in its window above the list (EMAIL_INBOX-F07, F09, F12, F18; «Conversación (ventana)»): its subject as
// the title, the contact and the account, its facts, the thread from the oldest email to the most recent, and the box
// to reply for whoever may answer; «Loading…», «The conversation could not be loaded» or «You have no access to this
// email account.»; a change refused says why; Back asks before throwing away a reply being written.
import { configureAssistant, createAssistant, FormModal, installAssistant, useAssistant } from '@erplora/ui/components';
import { afterEach, describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { conversation, errorFrame, flush, ionValue, message, mountInbox, READER, words, prop } from '../__tests__/mount-inbox';
import ConversationHead from './ConversationHead.vue';
import ConversationWindow from './ConversationWindow.vue';
import CustomerLink from './CustomerLink.vue';
import ReplyBox from './ReplyBox.vue';

afterEach(() => {
  installAssistant(undefined);
  configureAssistant(undefined);
});

async function mountWindow(options: { session?: typeof READER; answer?: [number, unknown] } = {}) {
  const m = await mountInbox(ConversationWindow, {
    session: options.session,
    props: { conversationId: 'c1', zone: 'Europe/Madrid' },
    api: () => Response.json(options.answer?.[1] ?? conversation(), { status: options.answer?.[0] ?? 200 }),
  });
  await m.live();
  const modal = () => m.wrapper.findComponent(FormModal as unknown as Component);
  return { ...m, modal };
}

describe('ConversationWindow', () => {
  it('opens as a reading window, on the whole screen of a phone, titled by the subject once it loads', async () => {
    const m = await mountWindow();
    expect(m.modal().props()).toMatchObject({ open: true, readonly: true, size: 'lg', phoneLayout: 'fullscreen' });
    expect(m.find('email-inbox-conversation-loading').text()).toBe('Loading…');
    await m.result('email_inbox.conversation.detail', conversation());
    expect(prop(m.modal(), 'title')).toBe('Cambiar mi cita del viernes');
    expect(m.find('email-inbox-conversation-loading').exists()).toBe(false);
  });

  it('shows the thread from the oldest email to the most recent', async () => {
    const m = await mountWindow();
    await m.result('email_inbox.conversation.detail', conversation());
    await m.result('email_inbox.message.list', {
      rows: [message({ id: 'm2', sent_at: '2026-12-03T10:00:00Z', text: 'Segundo' }), message({ id: 'm1', sent_at: '2026-12-02T10:00:00Z', text: 'Primero' })],
      total: 2,
      limit: 50,
      offset: 0,
    });
    const shown = m.wrapper.findAll('[data-testid="email-inbox-message"]').map((el) => words(el.element));
    expect(shown[0]).toContain('Primero');
    expect(shown[1]).toContain('Segundo');
  });

  it('says the person has no access to the account, or why it could not load', async () => {
    const none = await mountWindow();
    none.net.lastStream().push(errorFrame(none.subId('email_inbox.conversation.detail'), 'email_inbox.no_access'));
    await flush();
    expect(none.find('email-inbox-conversation-no-access').text()).toContain('You have no access to this email account.');
    const down = await mountWindow();
    down.net.lastStream().push(errorFrame(down.subId('email_inbox.conversation.detail'), 'boom'));
    await flush();
    expect(down.find('email-inbox-conversation-error').text()).toContain('The conversation could not be loaded');
  });

  it('moves it and links its card through the server, and says a refusal', async () => {
    const m = await mountWindow({ answer: [409, { error: { code: 'customer.invalid', message: 'This email is not valid.' } }] });
    await m.result('email_inbox.conversation.detail', conversation());
    m.wrapper.findComponent(ConversationHead).vm.$emit('move', { view: 'other', always: true });
    m.wrapper.findComponent(CustomerLink).vm.$emit('link', { create: true });
    await flush();
    const changes = m.sent().filter((call) => call.path !== '/api/email_inbox/conversations/read');
    expect(changes.map((call) => [call.path, call.body])).toEqual([
      ['/api/email_inbox/conversations/move', { id: 'c1', view: 'other', always: true }],
      ['/api/email_inbox/conversations/customer', { id: 'c1', create: true }],
    ]);
    expect(m.find('email-inbox-action-error').text()).toContain('This email is not valid.');
  });

  it('offers the reply only to whoever may answer', async () => {
    const m = await mountWindow();
    await m.result('email_inbox.conversation.detail', conversation());
    expect(m.find('email-inbox-composer').exists()).toBe(true);
    const reader = await mountWindow({ session: READER });
    await reader.result('email_inbox.conversation.detail', conversation());
    expect(reader.find('email-inbox-composer').exists()).toBe(false);
  });

  it('closes at once with nothing written, and asks before throwing away a reply being written', async () => {
    const m = await mountWindow();
    await m.result('email_inbox.conversation.detail', conversation());
    const canDismiss = prop(m.modal(), 'canDismiss') as () => Promise<boolean>;
    expect(await canDismiss()).toBe(true);
    await ionValue(m.find('email-inbox-reply-text').element, 'Hola', 'ionInput');
    let answered = false;
    const asked = canDismiss().then((yes) => (answered = yes));
    await flush();
    expect(document.body.textContent).toContain('Discard changes?');
    expect(answered).toBe(false);
    void asked;
  });

  it('closes and hands the reply to the assistant, with the conversation named', async () => {
    configureAssistant({ canUse: () => true } as unknown as Parameters<typeof configureAssistant>[0]);
    installAssistant(createAssistant({ post: async () => new Response() } as unknown as Parameters<typeof createAssistant>[0]));
    const m = await mountWindow();
    await m.result('email_inbox.conversation.detail', conversation());
    m.wrapper.findComponent(ReplyBox).vm.$emit('assist');
    await flush();
    expect(m.wrapper.emitted('close')).toHaveLength(1);
    expect(useAssistant().state.draft).toBe(
      'Draft a reply to Carmen Ruiz in the email conversation «Cambiar mi cita del viernes» of citas@salon.example.',
    );
    expect(useAssistant().state.open).toBe(true);
  });

  it('asks to close when the window closes', async () => {
    const m = await mountWindow();
    m.modal().vm.$emit('update:open', false);
    expect(m.wrapper.emitted('close')).toHaveLength(1);
  });
});
