// The composer under the thread (WHATSAPP_INBOX-F32, F33, F36) is the inboxes' shared one (`InboxComposer`), open:
// «Reply» writes to the customer within 24 hours of her last message and «Template» opens the approved ones; «Internal
// note» writes for the team. WhatsApp sends only text or templates and keeps no drafts, so there is no «Attach», no
// assistant, no clock and no draft state. Out of the window only «Template» sends, with the reason; with the number not
// connected, the month spent or no erplora.com, nothing is offered and the reason is said. A refusal keeps the text,
// and sending it again uses the same key (never twice).
import { formatDateTime, InboxComposer, SendLaterButton } from '@erplora/ui/components';
import { applySurface } from '@erplora/ui/shell';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { iconOnly, iconOnlyNamed } from '../../../../base/frontend/__tests__/icon-only';
import { ADMIN, click, EMPLOYEE, flush, followUpgrade, ionValue, mountInbox, settle, SIGNED } from '../__tests__/mount-inbox';
import type { ChannelOut } from '../operations/channel';
import type { ConversationDetailOut } from '../operations/conversations';
import MessageComposer from './MessageComposer.vue';
import TemplateSendModal from './TemplateSendModal.vue';

const mocks = vi.hoisted(() => ({ confirm: vi.fn() }));
vi.mock('@erplora/ui/components', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/components')>()),
  useConfirm: () => ({ confirm: mocks.confirm }),
}));

afterEach(() => mocks.confirm.mockReset());

const NOW = new Date('2026-10-15T10:00:00Z');

const conversation = (over: Partial<ConversationDetailOut> = {}): ConversationDetailOut => ({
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
  window_expires_at: '2026-10-16T09:50:00Z',
  can_send: true,
  send_blocked: null,
  ...over,
});

type Control = HTMLElement & { value?: unknown; disabled?: boolean; readonly?: boolean; placeholder?: string; maxlength?: number };

async function setup(
  over: Partial<ConversationDetailOut> = {},
  locale: 'en' | 'es' = 'en',
  extra: { channel?: ChannelOut | null; session?: typeof EMPLOYEE } = {},
) {
  // The composer follows only the business's zone until «Template» is pressed: a test of the hour opens the stream.
  const props = { conversation: conversation(over), now: NOW, ...(extra.channel !== undefined ? { channel: extra.channel } : {}) };
  const m = await mountInbox(MessageComposer, { props, locale, session: extra.session });
  await settle();
  const text = () => m.inDoc('whatsapp-inbox-composer-text') as Control;
  const send = () => m.inDoc('whatsapp-inbox-composer-send') as Control;
  const key = (index: number) => (m.sent()[index].body as { client_message_id: string }).client_message_id;
  return { ...m, text, send, key };
}

describe('MessageComposer: reply (WHATSAPP_INBOX-F32)', () => {
  it('is the inboxes’ shared composer, open on «Reply», with what WhatsApp sends and nothing it cannot', async () => {
    const s = await setup();
    const composer = s.wrapper.findComponent(InboxComposer);
    expect(composer.props()).toMatchObject({ open: true, mode: 'reply', attachable: false, assistant: false, maxlength: 4096 });
    expect(composer.props('modes').map((each: { value: string; note?: boolean }) => [each.value, !!each.note])).toEqual([
      ['reply', false],
      ['note', true],
    ]);
    expect(s.text().placeholder).toBe('Write your message');
    // No files, no assistant, no clock and no draft state: WhatsApp sends text or templates and keeps no drafts.
    for (const part of ['attach', 'assistant']) expect(s.inDoc(`whatsapp-inbox-composer-${part}`), part).toBeNull();
    expect(s.wrapper.findComponent(SendLaterButton).exists()).toBe(false);
    expect(s.find('whatsapp-inbox-composer-status').text()).toBe('');
  });

  it('«Send» is its icon, named, and waits for a text; the window says until when', async () => {
    const s = await setup();
    expect(iconOnly(s.find('whatsapp-inbox-composer-send'))).toEqual(iconOnlyNamed('Send'));
    expect(s.send().disabled).toBe(true);
    await ionValue(s.text(), 'Sí, mañana a las 10', 'ionInput');
    expect(s.send().disabled).toBe(false);
    await s.live();
    await s.result('base.business.get', { timezone: 'Atlantic/Canary' });
    const until = formatDateTime('2026-10-16T09:50:00Z', 'en', { timeZone: 'Atlantic/Canary' });
    expect(s.find('whatsapp-inbox-composer-window').text()).toBe(`You can write freely until ${until}.`);
  });

  it('sends through erplora.com and empties the box; the thread shows it by itself', async () => {
    const s = await setup();
    s.answer(201, { id: 'm9', status: 'sent' });
    await ionValue(s.text(), '  Sí, a las 10  ', 'ionInput');
    await click(s.send());
    await flush();
    expect(s.sent()).toEqual([
      {
        method: 'POST',
        path: '/api/whatsapp_inbox/messages/send',
        query: {},
        body: { id: 'c1', text: 'Sí, a las 10', client_message_id: expect.any(String) },
      },
    ]);
    expect(s.text().value).toBe('');
  });

  it('while the message is on its way the text stays, locked, and «Send» turns into «Sending»', async () => {
    const s = await setup();
    let arrive: (response: Response) => void = () => undefined;
    s.net.onApi(() => new Promise<Response>((resolve) => (arrive = resolve)));
    await ionValue(s.text(), 'Hola', 'ionInput');
    await click(s.send());
    expect(s.text()).toMatchObject({ value: 'Hola', readonly: true });
    expect(s.find('whatsapp-inbox-composer-send').attributes('aria-label')).toBe('Sending');
    await click(s.send());
    expect(s.sent()).toHaveLength(1);
    arrive(Response.json({ id: 'm9', status: 'queued' }, { status: 201 }));
    await settle();
    expect(s.text()).toMatchObject({ value: '', readonly: false });
  });

  it('a failed send keeps the text and says why with «Retry», which goes with the same key, even retouched', async () => {
    const s = await setup();
    s.answer(503, { error: { code: 'service_unavailable', message: 'The hub did not answer.' } });
    await ionValue(s.text(), 'Hola', 'ionInput');
    await click(s.send());
    await flush();
    const error = s.find('whatsapp-inbox-composer-error');
    expect(error.text()).toContain('Couldn’t send. What you wrote is still here.');
    expect(error.text()).toContain('The hub did not answer.');
    expect(s.text().value).toBe('Hola');
    // The hub may have kept it: a retouched text goes with the same key, so it is never sent twice.
    await ionValue(s.text(), 'Hola, Ana', 'ionInput');
    s.answer(201, { id: 'm9', status: 'queued' });
    await click(s.inDoc('whatsapp-inbox-composer-retry'));
    await flush();
    expect(s.sent()[1].body).toMatchObject({ text: 'Hola, Ana' });
    expect(s.key(1)).toBe(s.key(0));
    expect(s.find('whatsapp-inbox-composer-error').exists()).toBe(false);
    // Once the hub took it, the next message gets a key of its own.
    await ionValue(s.text(), 'Otra cosa', 'ionInput');
    await click(s.send());
    await flush();
    expect(s.key(2)).not.toBe(s.key(0));
  });

  it('Ctrl+Enter sends', async () => {
    const s = await setup();
    s.answer(201, { id: 'm9' });
    await ionValue(s.text(), 'Hola', 'ionInput');
    s.text().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }));
    await flush();
    expect(s.sent()).toHaveLength(1);
  });

  it('after 24 hours only a template is sent, and it says why', async () => {
    const s = await setup({ window_open: false, window_expires_at: '2026-10-14T09:00:00Z' });
    expect(s.find('whatsapp-inbox-composer-closed').text()).toContain('More than 24 hours have passed');
    expect(s.find('whatsapp-inbox-composer-window').exists()).toBe(false);
    await ionValue(s.text(), 'Hola', 'ionInput');
    expect(s.send().disabled).toBe(true);
    s.text().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }));
    await flush();
    expect(s.sent()).toEqual([]);
    expect((s.inDoc('whatsapp-inbox-composer-template') as Control).disabled).toBe(false);
  });

  it('a window that closes while it is on screen closes the box too', async () => {
    const s = await setup({ window_expires_at: '2026-10-15T09:59:00Z' });
    expect(s.find('whatsapp-inbox-composer-closed').exists()).toBe(true);
  });

  it('with the number not connected nothing is offered and the reason is said', async () => {
    const s = await setup({ can_send: false, send_blocked: 'not_connected' });
    expect(s.find('whatsapp-inbox-composer-blocked').text()).toContain('WhatsApp is not connected');
    // It is connected (or reconnected) in the inbox's own Settings (WHATSAPP_INBOX-F01, F02), not in erplora.com.
    expect(s.find('whatsapp-inbox-composer-blocked').text()).toContain('in Settings');
    expect(s.find('whatsapp-inbox-composer-blocked').text()).not.toContain('erplora.com');
    expect(s.find('whatsapp-inbox-composer-blocked').attributes('data-code')).toBe('not_connected');
    expect(s.find('whatsapp-inbox-composer-closed').exists()).toBe(false);
    await ionValue(s.text(), 'Hola', 'ionInput');
    expect(s.send().disabled).toBe(true);
    expect((s.inDoc('whatsapp-inbox-composer-template') as Control).disabled).toBe(true);
  });

  it('«Template», in words (no icon says it alone), opens «Send a template» for this conversation; the templates are read only from then on', async () => {
    const s = await setup();
    const template = s.find('whatsapp-inbox-composer-template');
    expect(template.text()).toBe('Template');
    // Opening a conversation never reopens the tab's stream a second time just for the templates.
    expect(s.wrapper.findComponent(TemplateSendModal).exists()).toBe(false);
    expect(s.params('whatsapp_inbox.template.list')).toEqual([]);
    await click(template.element);
    const modal = s.wrapper.findComponent(TemplateSendModal);
    expect(modal.props('conversationId')).toBe('c1');
    expect(modal.props('open')).toBe(true);
    expect(s.params('whatsapp_inbox.template.list')).toEqual([{ fillable: true, limit: 100 }]);
  });

  it('another conversation starts with an empty box, open, without the last one’s error', async () => {
    const s = await setup();
    s.answer(503, { error: { code: 'service_unavailable', message: 'The hub did not answer.' } });
    await ionValue(s.text(), 'Hola', 'ionInput');
    await click(s.send());
    await flush();
    await s.wrapper.setProps({ conversation: conversation({ id: 'c2' }) });
    await settle();
    expect(s.text().value).toBe('');
    // Folded in one conversation, the next one opens with its box ready to write in.
    mocks.confirm.mockResolvedValue(true);
    await ionValue(s.text(), 'Hola', 'ionInput');
    await click(s.inDoc('whatsapp-inbox-composer-discard'));
    expect(s.inDoc('whatsapp-inbox-composer-text')).toBeNull();
    await s.wrapper.setProps({ conversation: conversation({ id: 'c3' }) });
    await settle();
    expect(s.text().value).toBe('');
    expect(s.find('whatsapp-inbox-composer-error').exists()).toBe(false);
    s.answer(201, { id: 'm9' });
    await ionValue(s.text(), 'Hola', 'ionInput');
    await click(s.send());
    await flush();
    expect(s.key(1)).not.toBe(s.key(0));
  });
});

describe('MessageComposer: discarding what was written (WHATSAPP_INBOX-F32)', () => {
  it('asks before losing what was written; «Cancel» keeps it', async () => {
    const s = await setup();
    mocks.confirm.mockResolvedValue(false);
    await ionValue(s.text(), 'Hola', 'ionInput');
    expect(iconOnly(s.find('whatsapp-inbox-composer-discard'))).toEqual(iconOnlyNamed('Discard the draft'));
    await click(s.inDoc('whatsapp-inbox-composer-discard'));
    expect(mocks.confirm).toHaveBeenCalledWith({
      title: 'Discard the draft?',
      message: 'What you wrote in this reply is deleted.',
      tone: 'danger',
      confirmLabel: 'Discard',
      cancelLabel: 'Cancel',
    });
    expect(s.text().value).toBe('Hola');
  });

  it('«Discard» empties it and folds the composer to its line, which opens it again; the next message has a key of its own', async () => {
    const s = await setup();
    s.answer(503, { error: { code: 'service_unavailable', message: 'The hub did not answer.' } });
    await ionValue(s.text(), 'Hola', 'ionInput');
    await click(s.send());
    await flush();
    mocks.confirm.mockResolvedValue(true);
    await click(s.inDoc('whatsapp-inbox-composer-discard'));
    expect(s.inDoc('whatsapp-inbox-composer-text')).toBeNull();
    expect(s.find('whatsapp-inbox-composer-invite').text()).toBe('Write a message…');
    expect(iconOnly(s.find('whatsapp-inbox-composer-shortcut-note'))).toEqual(iconOnlyNamed('Internal note'));
    await click(s.inDoc('whatsapp-inbox-composer-invite'));
    expect(s.text().value).toBe('');
    expect(s.find('whatsapp-inbox-composer-error').exists()).toBe(false);
    s.answer(201, { id: 'm9' });
    await ionValue(s.text(), 'Otra cosa', 'ionInput');
    await click(s.send());
    await flush();
    expect(s.key(1)).not.toBe(s.key(0));
  });

  it('with nothing written it folds without asking', async () => {
    const s = await setup();
    await click(s.inDoc('whatsapp-inbox-composer-discard'));
    expect(mocks.confirm).not.toHaveBeenCalled();
    expect(s.find('whatsapp-inbox-composer-invite').exists()).toBe(true);
  });
});

describe('MessageComposer: internal note (WHATSAPP_INBOX-F36)', () => {
  it('names each tab with a hook of its own (Ionic keeps `value` as a property, not an attribute)', async () => {
    const s = await setup();
    // Ionic's `ion-label` hides its words from `textContent` in this DOM: they are read from its markup.
    expect(s.find('whatsapp-inbox-composer-mode-reply').find('ion-label').element.innerHTML).toBe('Reply');
    expect(s.find('whatsapp-inbox-composer-mode-note').find('ion-label').element.innerHTML).toBe('Internal note');
  });

  it('writes a note for the team, also when nothing can be sent', async () => {
    const s = await setup({ can_send: false, send_blocked: 'cap_reached', window_open: false });
    await ionValue(s.inDoc('whatsapp-inbox-composer-mode'), 'note');
    const note = s.inDoc('whatsapp-inbox-composer-note') as Control;
    expect(note.placeholder).toBe('Write a note only the team sees…');
    const add = s.inDoc('whatsapp-inbox-composer-add-note') as Control;
    expect(add.disabled).toBe(true);
    s.answer(201, { id: 'n1' });
    await ionValue(note, 'Llamar mañana', 'ionInput');
    await click(add);
    await flush();
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/whatsapp_inbox/notes', query: {}, body: { id: 'c1', text: 'Llamar mañana' } }]);
    expect((s.inDoc('whatsapp-inbox-composer-note') as Control).value).toBe('');
  });

  it('a note refused keeps its text and says why under it', async () => {
    const s = await setup();
    await ionValue(s.inDoc('whatsapp-inbox-composer-mode'), 'note');
    s.answer(422, { error: { code: 'invalid', message: 'The note is too long.' } });
    await ionValue(s.inDoc('whatsapp-inbox-composer-note'), 'Llamar mañana', 'ionInput');
    await click(s.inDoc('whatsapp-inbox-composer-add-note'));
    await flush();
    expect(s.find('whatsapp-inbox-composer-note-error').text()).toContain('The note is too long.');
    expect((s.inDoc('whatsapp-inbox-composer-note') as Control).value).toBe('Llamar mañana');
  });

  it('the shortcut of the folded line opens the note', async () => {
    const s = await setup();
    await click(s.inDoc('whatsapp-inbox-composer-discard'));
    await click(s.inDoc('whatsapp-inbox-composer-shortcut-note'));
    expect(s.inDoc('whatsapp-inbox-composer-note')).not.toBeNull();
  });

  it('speaks Spanish', async () => {
    const s = await setup({}, 'es');
    await s.live();
    await s.result('base.business.get', { timezone: 'Atlantic/Canary' });
    const until = formatDateTime('2026-10-16T09:50:00Z', 'es', { timeZone: 'Atlantic/Canary' });
    expect(s.find('whatsapp-inbox-composer-window').text()).toBe(`Puedes escribir libremente hasta el ${until}.`);
    expect(s.text().placeholder).toBe('Escribe tu mensaje');
    expect(iconOnly(s.find('whatsapp-inbox-composer-send'))).toEqual(iconOnlyNamed('Enviar'));
    expect(s.find('whatsapp-inbox-composer-template').text()).toBe('Plantilla');
    mocks.confirm.mockResolvedValue(true);
    await ionValue(s.text(), 'Hola', 'ionInput');
    await click(s.inDoc('whatsapp-inbox-composer-discard'));
    expect(mocks.confirm).toHaveBeenCalledWith({
      title: '¿Descartar el borrador?',
      message: 'Se borra lo escrito en esta respuesta.',
      tone: 'danger',
      confirmLabel: 'Descartar',
      cancelLabel: 'Cancelar',
    });
    expect(s.find('whatsapp-inbox-composer-invite').text()).toBe('Escribe un mensaje…');
  });
});

describe('MessageComposer: the plan’s messages (WHATSAPP_INBOX-F13)', () => {
  const CHANNEL: ChannelOut = {
    status: 'connected',
    phone_number: '+34910000000',
    display_name: 'Peluquería Ana',
    monthly_limit: 0,
    monthly_usage: 0,
    cap_reached: true,
    synced_at: '2026-10-15T09:00:00Z',
    manage_url: 'http://localhost:8001',
    plans_url: 'http://localhost:8001/store/plans',
  };
  const BLOCKED = { can_send: false, send_blocked: 'cap_reached' as const };

  it('a plan without WhatsApp messages: «Send» says so instead of sending, «Upgrade plan» for the owner', async () => {
    const s = await setup(BLOCKED, 'en', { channel: CHANNEL });
    const blocked = s.find('whatsapp-inbox-composer-blocked');
    expect(blocked.attributes('data-code')).toBe('cap_reached');
    expect(blocked.text()).toContain('Your plan does not include WhatsApp messages: nothing can be sent.');
    expect(blocked.text()).not.toContain('next month');
    expect(s.send().disabled).toBe(true);
    expect((s.inDoc('whatsapp-inbox-composer-template') as Control).disabled).toBe(true);
    expect(s.find('whatsapp-inbox-composer-upgrade').attributes()).toMatchObject({
      href: 'http://localhost:8001/store/plans',
      target: '_blank',
      rel: 'noopener',
    });
    const employee = await setup(BLOCKED, 'en', { channel: CHANNEL, session: EMPLOYEE });
    expect(employee.find('whatsapp-inbox-composer-blocked').text()).toContain('Your plan does not include WhatsApp messages');
    expect(employee.find('whatsapp-inbox-composer-upgrade').exists()).toBe(false);
    const admin = await setup(BLOCKED, 'en', { channel: CHANNEL, session: ADMIN });
    expect(admin.find('whatsapp-inbox-composer-blocked').exists()).toBe(true);
    expect(admin.find('whatsapp-inbox-composer-upgrade').exists()).toBe(false);
  });

  it('the reason stays in sight with the composer folded', async () => {
    const s = await setup(BLOCKED, 'en', { channel: CHANNEL });
    await click(s.inDoc('whatsapp-inbox-composer-discard'));
    expect(s.find('whatsapp-inbox-composer-invite').exists()).toBe(true);
    expect(s.find('whatsapp-inbox-composer-blocked').text()).toContain('Your plan does not include WhatsApp messages');
  });

  // «Upgrade plan» sells, and everything that sells is web only (surface.ts): in the installed app the link opened
  // nothing, so there the box says why it cannot send, without the link.
  it('«Upgrade plan» sells: never on the app surfaces, where the box still says why it cannot send', async () => {
    applySurface('mobile');
    try {
      const s = await setup(BLOCKED, 'en', { channel: CHANNEL });
      expect(s.find('whatsapp-inbox-composer-blocked').text()).toContain('Your plan does not include WhatsApp messages: nothing can be sent.');
      expect(s.find('whatsapp-inbox-composer-upgrade').exists()).toBe(false);
    } finally {
      applySurface('web');
    }
  });

  it('«Upgrade plan» goes with the pass: already signed in on erplora.com (BASE-F11, hub#723)', async () => {
    const s = await setup(BLOCKED, 'en', { channel: CHANNEL });
    s.answer(200, { url: SIGNED });
    expect(await followUpgrade(s.find('whatsapp-inbox-composer-upgrade').element)).toBe(SIGNED);
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/saas-pass', query: {}, body: { next: 'plan' } }]);
  });

  it('the month spent keeps its own words, with «Upgrade plan»; without the channel, only the words', async () => {
    const spent = await setup(BLOCKED, 'en', { channel: { ...CHANNEL, monthly_limit: 150, monthly_usage: 150 } });
    expect(spent.find('whatsapp-inbox-composer-blocked').text()).toContain("This month's WhatsApp messages of your plan are spent");
    expect(spent.find('whatsapp-inbox-composer-upgrade').text()).toBe('Upgrade plan');
    const unknown = await setup(BLOCKED);
    expect(unknown.find('whatsapp-inbox-composer-blocked').text()).toContain("This month's WhatsApp messages of your plan are spent");
    expect(unknown.find('whatsapp-inbox-composer-upgrade').exists()).toBe(false);
  });

  it('speaks Spanish', async () => {
    const s = await setup(BLOCKED, 'es', { channel: CHANNEL });
    expect(s.find('whatsapp-inbox-composer-blocked').text()).toContain('Tu plan no incluye mensajes de WhatsApp: no se puede enviar nada.');
    expect(s.find('whatsapp-inbox-composer-upgrade').text()).toBe('Mejorar el plan');
  });

  it('while the number needs reconnecting, «Send» says so as «Your number» does, never «not connected» (WHATSAPP_INBOX-F02)', async () => {
    const reconnect = { ...CHANNEL, status: 'reconnect_needed' as const, monthly_limit: 150, monthly_usage: 3, cap_reached: false };
    const off = { can_send: false, send_blocked: 'not_connected' as const };
    for (const [locale, said] of [
      ['en', 'The number needs reconnecting in Settings to send.'],
      ['es', 'Hay que reconectar el número en Ajustes para enviar.'],
    ] as const) {
      const s = await setup(off, locale, { channel: reconnect });
      const blocked = s.find('whatsapp-inbox-composer-blocked');
      expect(blocked.text(), locale).toBe(said);
      expect(blocked.text(), locale).not.toMatch(/not connected|no está conectado/);
      expect(s.send().disabled, locale).toBe(true);
    }
    // Disconnected for good, it is still «not connected».
    const gone = await setup(off, 'en', { channel: { ...reconnect, status: 'not_connected' } });
    expect(gone.find('whatsapp-inbox-composer-blocked').text()).toContain('WhatsApp is not connected');
  });
});
