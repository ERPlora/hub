// A conversation in the inbox's page (EMAIL_INBOX-F07, F09, F12, F18; «Conversación»): beside the list on a wide page
// or the whole page otherwise, with its subject at the top and its own way out; the contact and the account, its facts,
// the thread from the oldest email to the most recent, and the composer for whoever may answer; «Loading…», «The
// conversation could not be loaded» or «You have no access to this email account.»; a change refused says why; a note
// half written or a reply that could not be kept is told to the page, which asks before throwing it away; what is sent
// goes to the page for «Undo»; what is scheduled shows at the end of the thread, for everyone who reads it, and its
// author sends it now, changes its time or cancels it from there (EMAIL_INBOX-F28, F29); the assistant opens beside it
// and closes nothing.
import {
  configureAssistant,
  createAssistant,
  InboxAssignee,
  InboxComposer,
  InboxNote,
  InboxStatusChoice,
  installAssistant,
  useAssistant,
} from '@erplora/ui/components';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { conversation, errorFrame, flush, ionValue, message, mountInbox, READER, words, prop } from '../__tests__/mount-inbox';
import ConversationHead from './ConversationHead.vue';
import ConversationPane from './ConversationPane.vue';
import CustomerLink from './CustomerLink.vue';
import PaneTop from './PaneTop.vue';
import EmailComposer from './EmailComposer.vue';
import MessageActions from './MessageActions.vue';
import ScheduledMessage from './ScheduledMessage.vue';
import { draftOut } from '../__tests__/draft-out';

// Thursday 3 December 2026 in Madrid: what came that day says its time alone.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-03T12:00:00Z'));
});

afterEach(() => {
  vi.useRealTimers();
  installAssistant(undefined);
  configureAssistant(undefined);
});

async function mountPane(options: { session?: typeof READER; answer?: [number, unknown]; wide?: boolean } = {}) {
  const m = await mountInbox(ConversationPane, {
    session: options.session,
    props: { conversationId: 'c1', zone: 'Europe/Madrid', wide: options.wide ?? true },
    api: () => Response.json(options.answer?.[1] ?? conversation(), { status: options.answer?.[0] ?? 200 }),
  });
  await m.live();
  const top = () => m.wrapper.findComponent(PaneTop);
  return { ...m, top };
}

describe('ConversationPane', () => {
  it('is a part of the page, titled by the subject once it loads, with its own way out', async () => {
    const m = await mountPane({ wide: false });
    expect(m.find('email-inbox-conversation').element.tagName).toBe('SECTION');
    expect(m.find('email-inbox-conversation-loading').text()).toBe('Loading…');
    expect(m.top().props('copyLink'), 'no link to copy before it loads').toBe(false);
    await m.result('email_inbox.conversation.detail', conversation());
    expect(m.top().props()).toMatchObject({ title: 'Cambiar mi cita del viernes', wide: false, testid: 'email-inbox-conversation', copyLink: true });
    expect(m.find('email-inbox-conversation').attributes('aria-label')).toBe('Cambiar mi cita del viernes');
    expect(m.find('email-inbox-conversation-loading').exists()).toBe(false);
    m.top().vm.$emit('close');
    expect(m.wrapper.emitted('close')).toHaveLength(1);
  });

  it('shows the thread from the oldest email to the most recent', async () => {
    const m = await mountPane();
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
    const none = await mountPane();
    none.net.lastStream().push(errorFrame(none.subId('email_inbox.conversation.detail'), 'email_inbox.no_access'));
    await flush();
    expect(none.find('email-inbox-conversation-no-access').text()).toContain('You have no access to this email account.');
    expect(none.top().props('copyLink'), 'no link to copy for whoever may not read it').toBe(false);
    expect(none.top().props('title'), 'no longer loading').toBe('Conversation');
    const down = await mountPane();
    down.net.lastStream().push(errorFrame(down.subId('email_inbox.conversation.detail'), 'boom'));
    await flush();
    expect(down.find('email-inbox-conversation-error').text()).toContain('The conversation could not be loaded');
    expect(down.top().props('title')).toBe('Conversation');
  });

  it('takes «Copy link» away once the person loses access to the account of the conversation open', async () => {
    const m = await mountPane();
    await m.result('email_inbox.conversation.detail', conversation());
    expect(m.top().props('copyLink')).toBe(true);
    m.net.lastStream().push(errorFrame(m.subId('email_inbox.conversation.detail'), 'email_inbox.no_access'));
    await flush();
    expect(m.find('email-inbox-conversation-no-access').exists()).toBe(true);
    expect(m.top().props('copyLink')).toBe(false);
  });

  it('keeps its composer, with what is written, when reading the conversation fails for a moment', async () => {
    const m = await mountPane();
    await m.result('email_inbox.conversation.detail', conversation());
    expect(m.wrapper.findComponent(EmailComposer).exists()).toBe(true);
    m.net.lastStream().push(errorFrame(m.subId('email_inbox.conversation.detail'), 'boom'));
    await flush();
    expect(m.wrapper.findComponent(EmailComposer).exists()).toBe(true);
    expect(m.find('email-inbox-conversation-error').exists()).toBe(true);
  });

  it('moves it and links its card through the server, and says a refusal', async () => {
    const m = await mountPane({ answer: [409, { error: { code: 'customer.invalid', message: 'This email is not valid.' } }] });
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

  it('assigns it and changes its status with the inboxes’ shared pieces, through the server', async () => {
    const m = await mountPane({ answer: [200, conversation()] });
    await m.result('email_inbox.conversation.detail', conversation({ assigned_to_id: 'p9', assigned_to_name: 'Diego', status: 'pending' }));
    const assignee = m.wrapper.findComponent(InboxAssignee as unknown as Component);
    expect(prop(assignee, 'assignee')).toEqual({ id: 'p9', name: 'Diego' });
    expect(prop(assignee, 'canAssign')).toBe(true);
    expect(prop(m.wrapper.findComponent(InboxStatusChoice as unknown as Component), 'status')).toBe('pending');
    assignee.vm.$emit('assignToMe');
    assignee.vm.$emit('assign', 'p2');
    assignee.vm.$emit('unassign');
    m.wrapper.findComponent(InboxStatusChoice as unknown as Component).vm.$emit('change', 'closed');
    await flush();
    const changes = m.sent().filter((call) => call.path !== '/api/email_inbox/conversations/read');
    expect(changes.map((call) => [call.path, call.body])).toEqual([
      ['/api/email_inbox/conversations/assign', { id: 'c1', assignee: 'me', only_if_unassigned: true }],
      ['/api/email_inbox/conversations/assign', { id: 'c1', assignee_id: 'p2' }],
      ['/api/email_inbox/conversations/assign', { id: 'c1', unassign: true }],
      ['/api/email_inbox/conversations/status', { id: 'c1', status: 'closed' }],
    ]);
  });

  it('puts the notes in the thread, yellow, and adds one from «Internal note»', async () => {
    const note = { id: 'n1', conversation_id: 'c1', text: 'Prefiere tardes', author_id: 'p1', author_name: 'Marta', created_at: '2026-12-03T10:00:00Z', can_delete: true };
    const m = await mountPane({ answer: [201, note] });
    await m.result('email_inbox.conversation.detail', conversation());
    await m.result('email_inbox.note.list', { rows: [note], total: 1, limit: 100, offset: 0 });
    const shown = m.wrapper.findComponent(InboxNote as unknown as Component);
    expect([prop(shown, 'text'), prop(shown, 'author'), prop(shown, 'time'), prop(shown, 'canDelete')]).toEqual([
      'Prefiere tardes',
      'Marta',
      '11:00 AM',
      true,
    ]);
    m.wrapper.findComponent(EmailComposer).vm.$emit('add-note', 'Llamarla mañana');
    await flush();
    expect(m.sent().at(-1)).toMatchObject({ path: '/api/email_inbox/notes', body: { id: 'c1', text: 'Llamarla mañana' } });
  });

  it('offers the composer only to whoever may answer, from the conversation’s account, over its thread', async () => {
    const m = await mountPane();
    await m.result('email_inbox.conversation.detail', conversation());
    const composer = m.wrapper.findComponent(EmailComposer);
    expect([prop(composer, 'address'), prop(composer, 'target'), prop(composer, 'testid')]).toEqual([
      'citas@salon.example',
      { conversationId: 'c1' },
      'email-inbox-composer',
    ]);
    const reader = await mountPane({ session: READER });
    await reader.result('email_inbox.conversation.detail', conversation());
    expect(reader.wrapper.findComponent(EmailComposer).exists()).toBe(false);
  });

  it('tells the page while an internal note is being written, so leaving asks first', async () => {
    const m = await mountPane();
    await m.result('email_inbox.conversation.detail', conversation());
    m.wrapper.findComponent(EmailComposer).vm.$emit('update:note', 'Llamarla');
    await flush();
    expect(m.wrapper.emitted('dirty')).toEqual([[true]]);
    m.wrapper.findComponent(EmailComposer).vm.$emit('update:note', '  ');
    await flush();
    expect(m.wrapper.emitted('dirty')).toEqual([[true], [false]]);
  });

  it('tells the page while a reply could not be kept, so leaving asks first; a reply kept asks nothing', async () => {
    const m = await mountPane();
    await m.result('email_inbox.conversation.detail', conversation());
    m.wrapper.findComponent(EmailComposer).vm.$emit('holding', true);
    await flush();
    m.wrapper.findComponent(EmailComposer).vm.$emit('holding', false);
    await flush();
    expect(m.wrapper.emitted('dirty')).toEqual([[true], [false]]);
  });

  it('holds its way out while the reply is being sent, and hands what was sent to the page for «Undo»', async () => {
    const m = await mountPane();
    await m.result('email_inbox.conversation.detail', conversation());
    m.wrapper.findComponent(EmailComposer).vm.$emit('sending', true);
    await flush();
    expect(m.top().props('held')).toBe(true);
    m.wrapper.findComponent(EmailComposer).vm.$emit('sending', false);
    const sent = { id: 'd1', conversation_id: 'c1', account_id: 'a1', send_at: '2026-12-03T12:00:10Z' };
    m.wrapper.findComponent(EmailComposer).vm.$emit('sent', sent);
    await flush();
    expect(m.top().props('held')).toBe(false);
    expect(m.wrapper.emitted('sending')).toEqual([[true], [false]]);
    expect(m.wrapper.emitted('sent')).toEqual([[sent]]);
  });

  it('a refused status goes back to the one the conversation has', async () => {
    const m = await mountPane({ answer: [409, { error: { code: 'internal_error', message: 'Not now.' } }] });
    await m.result('email_inbox.conversation.detail', conversation({ status: 'open' }));
    await ionValue(m.find('email-inbox-detail-status-choice').element, 'closed');
    expect(m.find('email-inbox-action-error').text()).toContain('Not now.');
    expect((m.find('email-inbox-detail-status-choice').element as HTMLElement & { value?: string }).value).toBe('open');
  });

  it('shows its scheduled emails after the thread, and its author acts on them through the server', async () => {
    const m = await mountPane();
    await m.result('email_inbox.conversation.detail', conversation());
    const later = draftOut({ id: 's1', status: 'scheduled', send_at: '2026-12-04T07:00:00Z', version: 3 });
    const theirs = draftOut({ id: 's2', status: 'failed', mine: false, author_name: 'Marta', error: 'No salió.' });
    await m.result('email_inbox.draft.for_conversation', { draft: null, scheduled: [later, theirs], reply_to: [] });
    const shown = m.wrapper.findAllComponents(ScheduledMessage);
    expect(shown.map((one) => prop<{ id: string }>(one, 'draft').id)).toEqual(['s1', 's2']);
    expect(prop(shown[0], 'contact')).toBe('Carmen Ruiz');
    const thread = m.find('email-inbox-thread').element;
    expect(thread.compareDocumentPosition(shown[0].element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    shown[0].vm.$emit('send-now');
    shown[0].vm.$emit('reschedule', '2026-12-04T08:00:00.000Z');
    shown[0].vm.$emit('cancel');
    shown[1].vm.$emit('take');
    await flush();
    const asked = m.sent().filter((call) => call.path.startsWith('/api/email_inbox/drafts/')).map((call) => call.path);
    expect(asked).toEqual([
      '/api/email_inbox/drafts/send-now',
      '/api/email_inbox/drafts/schedule',
      '/api/email_inbox/drafts/cancel',
      '/api/email_inbox/drafts/take',
    ]);
    expect(prop(shown[1], 'canTake')).toBe(true);
  });

  it('hands what is scheduled from its composer to the page', async () => {
    const m = await mountPane();
    await m.result('email_inbox.conversation.detail', conversation());
    expect(m.wrapper.findComponent(EmailComposer).props()).not.toHaveProperty('schedulable');
    const later = draftOut({ status: 'scheduled', send_at: '2026-12-04T07:00:00Z' });
    m.wrapper.findComponent(EmailComposer).vm.$emit('scheduled', later);
    expect(m.wrapper.emitted('scheduled')).toEqual([[later]]);
  });

  it('opens the assistant beside it from its composer, with its question box left as it was, and closes nothing', async () => {
    configureAssistant({ canUse: () => true } as unknown as Parameters<typeof configureAssistant>[0]);
    installAssistant(createAssistant({ post: async () => new Response() } as unknown as Parameters<typeof createAssistant>[0]));
    const m = await mountPane();
    await m.result('email_inbox.conversation.detail', conversation());
    await m.result('email_inbox.draft.for_conversation', { draft: null, scheduled: [], reply_to: [] });
    m.wrapper.findComponent(InboxComposer).vm.$emit('assist');
    await flush();
    expect(m.wrapper.emitted('close')).toBeUndefined();
    expect(document.body.textContent).not.toContain('Discard changes?');
    expect([useAssistant().state.draft, useAssistant().state.open]).toEqual(['', true]);
  });

  it('names its conversation to the composer the assistant writes in', async () => {
    const m = await mountPane();
    await m.result('email_inbox.conversation.detail', conversation());
    expect(prop(m.wrapper.findComponent(EmailComposer), 'subject')).toBe('Cambiar mi cita del viernes');
  });
});

describe('ConversationPane: reply to all, forward and move', () => {
  const ROWS = { rows: [message({ id: 'm2', text: 'Otra cena' }), message({ id: 'm1', sent_at: '2026-12-02T10:00:00Z' })], total: 2, limit: 50, offset: 0 };

  async function opened() {
    const m = await mountPane();
    await m.result('email_inbox.conversation.detail', conversation());
    await m.result('email_inbox.message.list', ROWS);
    return m;
  }

  it('opens a forward of an email in the composer’s place, from the account of the conversation, and back to a reply', async () => {
    const m = await opened();
    m.wrapper.findComponent(ConversationHead).vm.$emit('answer', 'forward');
    await flush();
    const forward = m.wrapper.findComponent(EmailComposer);
    expect([forward.props('forwardOf')?.id, forward.props('testid')]).toEqual(['m2', 'email-inbox-forward']);
    forward.vm.$emit('reply', 'reply');
    await flush();
    expect(m.wrapper.findComponent(EmailComposer).props('forwardOf')).toBeUndefined();
    m.wrapper.findComponent(ConversationHead).vm.$emit('answer', 'forward');
    await flush();
    m.wrapper.findComponent(EmailComposer).vm.$emit('discarded');
    await flush();
    expect(m.wrapper.findComponent(EmailComposer).props('forwardOf'), 'thrown away, the reply is back').toBeUndefined();
  });

  it('opens the forward pressed before the emails of the conversation have come, once they do', async () => {
    const m = await mountPane();
    await m.result('email_inbox.conversation.detail', conversation());
    m.wrapper.findComponent(ConversationHead).vm.$emit('answer', 'forward');
    await flush();
    await m.result('email_inbox.message.list', ROWS);
    expect(m.wrapper.findComponent(EmailComposer).props('forwardOf')?.id).toBe('m2');
  });

  it.each(['forward', 'reply'])('brings the composer into view for a %s: the button pressed may be a whole thread away', async (mode) => {
    const seen = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => undefined);
    const m = await opened();
    m.wrapper.findComponent(ConversationHead).vm.$emit('answer', mode);
    await flush();
    await m.result('email_inbox.draft.for_conversation', { draft: null, scheduled: [], reply_to: [] });
    await vi.waitFor(() => expect(seen.mock.contexts).toEqual([m.wrapper.findComponent(InboxComposer).element]));
    seen.mockRestore();
  });

  it('answers the email whose button was pressed, from its composer', async () => {
    const m = await opened();
    await m.result('email_inbox.draft.for_conversation', { draft: null, scheduled: [], reply_to: [] });
    const [first] = m.wrapper.findAll('[data-testid="email-inbox-message"]');
    await first.find('[data-testid="email-inbox-message-summary"]').trigger('click');
    await flush();
    await first.find('[data-testid="email-inbox-message-reply-all"]').trigger('click');
    await flush();
    expect(m.sent().filter((call) => call.path.endsWith('/drafts/save'))[0]?.body).toMatchObject({ answers_id: 'm1', reply_all: true });
  });

  it('moves an email to a new conversation and tells the page where it went', async () => {
    const moved = { id: 'm2', conversation_id: 'c9', from_conversation_id: 'c1' };
    const m = await mountInbox(ConversationPane, {
      props: { conversationId: 'c1', zone: 'Europe/Madrid', wide: true },
      api: ({ url }) => Response.json(url.includes('move-to-new') ? moved : conversation()),
    });
    await m.live();
    await m.result('email_inbox.conversation.detail', conversation());
    await m.result('email_inbox.message.list', ROWS);
    const [, last] = m.wrapper.findAll('[data-testid="email-inbox-message"]');
    last.findComponent(MessageActions).vm.$emit('move');
    await flush();
    expect(m.wrapper.emitted('moved')?.at(-1)).toEqual([moved]);
  });
});
