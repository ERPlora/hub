// The open conversation, in a panel above the inbox (WHATSAPP_INBOX-F05, F07, F10, F35, F37): who it is
// and their number, the status and «Close»; the customer card (View card, Unlink) or «Link to a card» /
// «Create card»; «Assigned to» (the team for whoever may assign, «Assign to me» for everyone); the
// status buttons; the live thread with its notes and «View earlier»; the composer; «Erase this number's
// data» for owner and admin, asked first. Opening it leaves it read.
import { CopyLinkButton } from '@erplora/ui/components';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import { click, EMPLOYEE, errorFrame, flush, ionValue, MANAGER, type MountOptions, mountInbox, settle, WITHOUT_CONTACT } from '../__tests__/mount-inbox';
import { afterIonic } from '../../../../base/frontend/__tests__/window-leaves';
import { useUnsentWriting } from '../../../../base/frontend/lib/unsent-writing';
import { inboxWriting } from '../lib/writing';
import type { ChannelOut } from '../operations/channel';
import type { ConversationDetailOut } from '../operations/conversations';
import type { MessageOut } from '../operations/messages';
import type { NoteOut } from '../operations/notes';
import MessageComposer from './MessageComposer.vue';
import ConversationPanel from './ConversationPanel.vue';
import ThreadView from './ThreadView.vue';

const mocks = vi.hoisted(() => ({ confirm: vi.fn() }));
vi.mock('@erplora/ui/components', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/components')>()),
  useConfirm: () => ({ confirm: mocks.confirm }),
}));

afterEach(() => mocks.confirm.mockReset());

const DETAIL = 'whatsapp_inbox.conversation.detail';
const MESSAGES = 'whatsapp_inbox.message.list';
const NOTES = 'whatsapp_inbox.note.list';

const detail = (over: Partial<ConversationDetailOut> = {}): ConversationDetailOut => ({
  id: 'c1',
  phone: '+34600111222',
  contact_name: 'Ana',
  display_name: 'Ana',
  customer_id: null,
  customer_name: '',
  assigned_to_id: null,
  assigned_to_name: '',
  status: 'open',
  unread_count: 0,
  last_message_at: '2026-10-15T09:50:00Z',
  last_message_preview: 'Hola',
  last_message_direction: 'inbound',
  last_message_kind: 'text',
  last_inbound_at: '2026-10-15T09:50:00Z',
  flagged: false,
  created_at: '2026-10-15T09:50:00Z',
  window_open: true,
  window_expires_at: '2099-10-16T09:50:00Z',
  can_send: true,
  send_blocked: null,
  auto_reply_paused_until: null,
  ...over,
});
const message = (id: string, sent_at: string): MessageOut => ({
  id,
  conversation_id: 'c1',
  direction: 'inbound',
  origin: 'customer',
  source: 'live',
  kind: 'text',
  body: `texto ${id}`,
  media_url: '',
  media_mime_type: '',
  media_filename: '',
  media_caption: '',
  template_name: '',
  status: 'received',
  error_code: '',
  error_message: '',
  wa_message_id: `wamid.${id}`,
  reply_to: '',
  reply_id: '',
  sent_by_name: '',
  sent_at,
  status_at: null,
});
const NOTE: NoteOut = { id: 'n1', conversation_id: 'c1', text: 'Llamar', author_id: '01a16000-0000-7000-8000-0000000000b1', author_name: 'Ana', created_at: '2026-10-15T09:55:00Z', can_delete: true };
const page = <T>(rows: T[], total = rows.length) => ({ rows, total, limit: 50, offset: 0 });

/** CustomerSearch of the Customers app with its window: «open» opens it, «pick» hands Marta's card and closes it; Ionic
 *  says it closed it later, with its `didDismiss`. */
const CustomerSearchStub = defineComponent({
  props: { open: Boolean },
  emits: ['update:modelValue', 'update:open', 'didDismiss'],
  setup(_, { emit }) {
    return () => [
      h('button', { 'data-testid': 'customer-search-stub-open', onClick: () => emit('update:open', true) }, 'open'),
      h('button', { 'data-testid': 'customer-search-stub', onClick: () => (emit('update:modelValue', { customer_id: 'k9', customer_name: 'Marta' }), emit('update:open', false)) }, 'pick'),
    ];
  },
});

async function setup(over: Partial<ConversationDetailOut> = {}, options: MountOptions = {}) {
  const m = await mountInbox(ConversationPanel, {
    stubs: { CustomerSearch: CustomerSearchStub },
    ...options,
    props: { conversationId: 'c1', unsent: useUnsentWriting(inboxWriting), ...options.props },
  });
  await m.live();
  await m.result(DETAIL, detail(over));
  await m.result(MESSAGES, page([message('m1', '2026-10-15T09:50:00Z')]));
  await m.result(NOTES, page([NOTE]));
  await settle();
  return m;
}

describe('ConversationPanel: the customer’s number', () => {
  it('is not painted when it came without it, and the masked number names whoever wrote without a name', async () => {
    const s = await setup({ phone: null, contact_name: '', display_name: '+346••••1222' }, { session: WITHOUT_CONTACT });
    expect(s.wrapper.find('[data-testid="whatsapp-inbox-detail-phone"]').exists()).toBe(false);
    expect(s.find('whatsapp-inbox-detail-name').text()).toBe('+346••••1222');
  });

  it('names whoever wrote without a name with its digits grouped, as Customers writes it', async () => {
    const s = await setup({ contact_name: '', display_name: '+34600111222' });
    expect(s.find('whatsapp-inbox-detail-name').text()).toBe('+34 600 111 222');
  });
});

describe('ConversationPanel: what it shows', () => {
  it('follows the conversation, its last 50 messages and its notes', async () => {
    const s = await setup();
    expect(s.params(DETAIL)).toEqual([{ id: 'c1' }]);
    expect(s.params(MESSAGES)).toEqual([{ id: 'c1', limit: 50, offset: 0 }]);
    expect(s.params(NOTES)).toEqual([{ id: 'c1', limit: 100 }]);
    expect(s.find('whatsapp-inbox-detail-name').text()).toBe('Ana');
    expect(s.find('whatsapp-inbox-detail-phone').text()).toBe('+34 600 111 222');
    expect(s.find('whatsapp-inbox-detail-status').text()).toContain('Open');
    const thread = s.wrapper.findComponent(ThreadView);
    expect(thread.props('messages')).toHaveLength(1);
    expect(thread.props('notes')).toEqual([NOTE]);
    expect(s.wrapper.findComponent(MessageComposer).props('conversation')).toMatchObject({ id: 'c1' });
    expect(s.wrapper.findComponent(MessageComposer).props('channel')).toBeNull();
  });

  it('hands the business’s channel to the box, which says why nothing can be sent (WHATSAPP_INBOX-F02)', async () => {
    const channel: ChannelOut = {
      status: 'not_connected',
      phone_number: '',
      display_name: '',
      synced_at: '2026-10-15T09:00:00Z',
      manage_url: 'http://localhost:8001',
    };
    const s = await setup({ can_send: false, send_blocked: 'not_connected' }, { props: { conversationId: 'c1', channel } });
    expect(s.wrapper.findComponent(MessageComposer).props('channel')).toEqual(channel);
    expect(s.find('whatsapp-inbox-composer-blocked').text()).toContain('WhatsApp is not connected');
  });

  it('tells the thread whether the number still needs reconnecting, so a refused bubble offers «Reconnect» only then (WHATSAPP_INBOX-F34, F02)', async () => {
    const channel: ChannelOut = {
      status: 'reconnect_needed',
      phone_number: '+34910000000',
      display_name: 'Peluquería Ana',
      synced_at: '2026-10-15T09:00:00Z',
      manage_url: 'http://localhost:8001',
    };
    const s = await setup({ can_send: false, send_blocked: 'not_connected' }, { props: { conversationId: 'c1', channel } });
    expect(s.wrapper.findComponent(ThreadView).props('reconnectNeeded')).toBe(true);
    await s.wrapper.setProps({ channel: { ...channel, status: 'connected' } });
    expect(s.wrapper.findComponent(ThreadView).props('reconnectNeeded')).toBe(false);
    expect((await setup()).wrapper.findComponent(ThreadView).props('reconnectNeeded')).toBe(false);
  });

  it('«View earlier» follows one more page of 50', async () => {
    const s = await setup();
    await s.result(MESSAGES, page([message('m1', '2026-10-15T09:50:00Z')], 120));
    s.wrapper.findComponent(ThreadView).vm.$emit('earlier');
    await flush();
    expect(s.params(MESSAGES)).toEqual([
      { id: 'c1', limit: 50, offset: 0 },
      { id: 'c1', limit: 50, offset: 50 },
    ]);
  });

  it('opening a conversation with unread messages leaves it read', async () => {
    const s = await setup({ unread_count: 3 });
    expect(s.sent()).toContainEqual({ method: 'POST', path: '/api/whatsapp_inbox/conversations/mark_read', query: {}, body: { id: 'c1' } });
  });

  it('a message of a burst that comes while the mark is on its way is left read too', async () => {
    const s = await setup();
    const marks = () => s.sent().filter((call) => call.path.endsWith('/mark_read')).length;
    let answer: (response: Response) => void = () => undefined;
    s.net.onApi(() => new Promise<Response>((resolve) => (answer = resolve)));
    await s.result(DETAIL, detail({ unread_count: 1 }), {}, 2);
    await s.result(DETAIL, detail({ unread_count: 1, last_message_preview: 'Ubicación' }), {}, 3);
    expect(marks()).toBe(1);
    answer(Response.json(detail()));
    await settle();
    expect(marks()).toBe(2);
  });

  it('another conversation gets a thread of its own, which opens at its end wherever the one before was being read', async () => {
    const s = await setup();
    const before = s.find('whatsapp-inbox-thread').element;
    await s.wrapper.setProps({ conversationId: 'c2' });
    expect(s.find('whatsapp-inbox-thread').element).not.toBe(before);
  });

  it('what is sent or noted goes to the end of the thread', async () => {
    const s = await setup();
    const thread = s.find('whatsapp-inbox-thread').element as HTMLElement;
    Object.defineProperty(thread, 'scrollHeight', { value: 1000 });
    thread.scrollTop = 200;
    s.wrapper.findComponent(MessageComposer).vm.$emit('written');
    expect(thread.scrollTop).toBe(1000);
  });

  it('«Close» goes back to the list', async () => {
    const s = await setup();
    await click(s.inDoc('whatsapp-inbox-detail-close'));
    expect(s.wrapper.emitted('close')).toHaveLength(1);
  });

  it('carries «Copy link» beside «Close», as plain as it: the conversation is at its own address', async () => {
    const s = await setup();
    type Button = { fill?: string; size?: string };
    const look = (element: Element) => [(element as Button).fill, (element as Button).size];
    const copy = s.wrapper.findComponent(CopyLinkButton);
    expect(copy.attributes('data-testid')).toBe('whatsapp-inbox-detail-copy-link');
    expect(look(copy.element)).toEqual(look(s.wrapper.get('[data-testid="whatsapp-inbox-detail-close"]').element));
  });
});

describe('ConversationPanel: the card (WHATSAPP_INBOX-F37)', () => {
  it.each([
    ['en', 'Link to a card'],
    ['es', 'Unir a una ficha'],
  ] as const)('without a card, the button to join one says so, not «assign» (%s)', async (locale, said) => {
    const s = await setup({}, { locale, stubs: {} });
    expect(s.inDoc('customer-search-trigger')?.textContent?.trim()).toBe(said);
  });

  it('without a card: link one from Customers’ search or create it', async () => {
    const s = await setup();
    s.answer(200, detail({ customer_id: 'k9', customer_name: 'Marta' }));
    await click(s.inDoc('customer-search-stub'));
    await click(s.inDoc('whatsapp-inbox-detail-create-card'));
    expect(s.sent().filter((c) => c.path.endsWith('/link_customer')).map((c) => c.body)).toEqual([
      { id: 'c1', customer_id: 'k9' },
      { id: 'c1', create: true },
    ]);
  });

  it('a card picked in Customers’ search: the search leaves the panel only once Ionic has closed its window', async () => {
    const s = await setup();
    await click(s.inDoc('customer-search-stub-open'));
    s.answer(200, detail({ customer_id: 'k9', customer_name: 'Marta' }));
    await click(s.inDoc('customer-search-stub'));
    await s.result(DETAIL, detail({ customer_id: 'k9', customer_name: 'Marta' }));
    await settle();
    // Ionic is still putting the window back where it was: taken out now, it throws.
    const search = s.wrapper.findComponent(CustomerSearchStub);
    expect(search.exists()).toBe(true);
    search.vm.$emit('didDismiss');
    await afterIonic();
    expect(s.wrapper.findComponent(CustomerSearchStub).exists()).toBe(false);
    expect(s.find('whatsapp-inbox-detail-customer').text()).toContain('Marta');
  });

  it('with a card: its name, «View card» and «Unlink»', async () => {
    const s = await setup({ customer_id: 'k9', customer_name: 'Marta Ruiz' });
    expect(s.find('whatsapp-inbox-detail-customer').text()).toContain('Marta Ruiz');
    expect(s.inDoc('whatsapp-inbox-detail-view-card')?.getAttribute('href')).toBe('/customer/customers/k9');
    s.answer(200, detail());
    await click(s.inDoc('whatsapp-inbox-detail-unlink'));
    expect(s.sent().at(-1)?.body).toEqual({ id: 'c1', unlink: true });
  });
});

describe('ConversationPanel: assignment and status (WHATSAPP_INBOX-F07, F35)', () => {
  it('«Assign to me» never takes it from somebody else', async () => {
    const s = await setup({}, { session: EMPLOYEE });
    s.answer(200, detail({ assigned_to_id: '01a16000-0000-7000-8000-0000000000b2', assigned_to_name: 'Luis' }));
    await click(s.inDoc('whatsapp-inbox-detail-assign-me'));
    expect(s.sent().at(-1)?.body).toEqual({ id: 'c1', assignee: 'me', only_if_unassigned: true });
    // An employee does not choose somebody else.
    expect(s.inDoc('whatsapp-inbox-detail-assignee')).toBeNull();
  });

  it('a manager chooses anybody of the team and can remove the assignment', async () => {
    const s = await setup({ assigned_to_id: '01a16000-0000-7000-8000-0000000000b7', assigned_to_name: 'Marta' }, { session: MANAGER });
    expect(s.inDoc('whatsapp-inbox-detail-assignee')).not.toBeNull();
    s.answer(200, detail());
    await click(s.inDoc('whatsapp-inbox-detail-unassign'));
    expect(s.sent().at(-1)?.body).toEqual({ id: 'c1', unassign: true });
  });

  it('who has it is said; an employee may only take it off themselves', async () => {
    const mine = await setup({ assigned_to_id: '01a16000-0000-7000-8000-0000000000b2', assigned_to_name: 'Luis' }, { session: EMPLOYEE });
    expect(mine.find('whatsapp-inbox-detail-assigned').text()).toContain('Luis');
    expect(mine.inDoc('whatsapp-inbox-detail-unassign')).not.toBeNull();
    expect(mine.inDoc('whatsapp-inbox-detail-assign-me')).toBeNull();
    const theirs = await setup({ assigned_to_id: '01a16000-0000-7000-8000-0000000000b7', assigned_to_name: 'Marta' }, { session: EMPLOYEE });
    expect(theirs.inDoc('whatsapp-inbox-detail-unassign')).toBeNull();
  });

  it('the status buttons set open, pending or closed', async () => {
    const s = await setup();
    s.answer(200, detail({ status: 'pending' }));
    await ionValue(s.inDoc('whatsapp-inbox-detail-status-choice'), 'pending');
    expect(s.sent().at(-1)).toEqual({ method: 'POST', path: '/api/whatsapp_inbox/conversations/set_status', query: {}, body: { id: 'c1', status: 'pending' } });
  });

  it('a refused status goes back to the one the conversation has', async () => {
    const s = await setup();
    s.answer(409, { error: { code: 'internal_error', message: 'Not now.' } });
    await ionValue(s.inDoc('whatsapp-inbox-detail-status-choice'), 'pending');
    expect(s.find('whatsapp-inbox-action-error').text()).toContain('Not now.');
    expect((s.inDoc('whatsapp-inbox-detail-status-choice') as HTMLElement & { value?: string }).value).toBe('open');
  });

  it('a refused change says why', async () => {
    const s = await setup({}, { session: EMPLOYEE });
    s.answer(409, { error: { code: 'whatsapp_inbox.already_assigned', message: 'This conversation is already with Marta.' } });
    await click(s.inDoc('whatsapp-inbox-detail-assign-me'));
    await flush();
    expect(s.find('whatsapp-inbox-action-error').text()).toContain('This conversation is already with Marta.');
  });
});

describe('ConversationPanel: the automatic answer, paused while a person has the conversation (WHATSAPP_INBOX-F41)', () => {
  const PAUSED = { auto_reply_paused_until: '2099-10-15T14:00:00Z' };

  it('says it is paused only when it is, and resumes it', async () => {
    const s = await setup();
    expect(s.inDoc('whatsapp-inbox-auto-reply-paused')).toBeNull();
    await s.result(DETAIL, detail(PAUSED));
    expect(s.inDoc('whatsapp-inbox-auto-reply-paused')).not.toBeNull();
    s.answer(200, detail());
    await click(s.inDoc('whatsapp-inbox-auto-reply-resume'));
    expect(s.sent().at(-1)).toEqual({ method: 'POST', path: '/api/whatsapp_inbox/conversations/resume_auto_reply', query: {}, body: { id: 'c1' } });
    await s.result(DETAIL, detail());
    expect(s.inDoc('whatsapp-inbox-auto-reply-paused')).toBeNull();
  });

  it('a refused resume says why and stays paused', async () => {
    const s = await setup(PAUSED, { session: EMPLOYEE });
    s.answer(409, { error: { code: 'internal_error', message: 'Not now.' } });
    await click(s.inDoc('whatsapp-inbox-auto-reply-resume'));
    await flush();
    expect(s.find('whatsapp-inbox-action-error').text()).toContain('Not now.');
    expect(s.inDoc('whatsapp-inbox-auto-reply-paused')).not.toBeNull();
  });
});

describe('ConversationPanel: erasing and notes (WHATSAPP_INBOX-F10, F36)', () => {
  it('only owner and admin see «Erase this number’s data»; it asks first, naming the number', async () => {
    expect((await setup({}, { session: MANAGER })).inDoc('whatsapp-inbox-detail-erase')).toBeNull();
    const s = await setup();
    mocks.confirm.mockResolvedValue(false);
    await click(s.inDoc('whatsapp-inbox-detail-erase'));
    expect(mocks.confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Erase this number's data?",
        message: 'Every message, attachment and note of +34 600 111 222 will be erased. This cannot be undone.',
        tone: 'danger',
        confirmLabel: 'Erase data',
      }),
    );
    expect(s.sent().some((c) => c.path.endsWith('/erase'))).toBe(false);
    mocks.confirm.mockResolvedValue(true);
    s.answer(200, { id: 'c1' });
    await click(s.inDoc('whatsapp-inbox-detail-erase'));
    await flush();
    expect(s.sent().at(-1)?.path).toBe('/api/whatsapp_inbox/conversations/erase');
    expect(s.wrapper.emitted('erased')).toHaveLength(1);
  });

  it('«Retry» on a message that did not leave hands it to erplora.com again', async () => {
    const s = await setup();
    s.answer(200, { ...message('m9', '2026-10-15T09:58:00Z'), status: 'sending' });
    s.wrapper.findComponent(ThreadView).vm.$emit('retry', message('m9', '2026-10-15T09:58:00Z'));
    await flush();
    expect(s.sent().at(-1)).toEqual({ method: 'POST', path: '/api/whatsapp_inbox/messages/retry', query: {}, body: { id: 'm9' } });
  });

  it('deleting a note asks first', async () => {
    const s = await setup();
    mocks.confirm.mockResolvedValue(true);
    s.answer(200, { id: 'n1' });
    s.wrapper.findComponent(ThreadView).vm.$emit('deleteNote', NOTE);
    await flush();
    await flush();
    expect(mocks.confirm).toHaveBeenCalledWith(expect.objectContaining({ title: 'Delete this note?', tone: 'danger' }));
    expect(s.sent().at(-1)).toEqual({ method: 'POST', path: '/api/whatsapp_inbox/notes/delete', query: {}, body: { id: 'n1' } });
  });

  it('a conversation that cannot be loaded says why', async () => {
    const m = await mountInbox(ConversationPanel, { props: { conversationId: 'c1', unsent: useUnsentWriting(inboxWriting) }, stubs: { CustomerSearch: CustomerSearchStub } });
    await m.live();
    m.net.lastStream().push(errorFrame(m.subId(DETAIL), 'whatsapp_inbox.conversation_not_found'));
    await flush();
    expect(m.find('whatsapp-inbox-detail-error').text()).toContain('msg whatsapp_inbox.conversation_not_found');
  });
});
