// The composer under the thread (WHATSAPP_INBOX-F32, F33, F36) is the inboxes' shared one (`InboxComposer`), open:
// «Reply» writes to the customer within 24 hours of her last message and «Template» opens the approved ones; «Internal
// note» writes for the team. WhatsApp sends only text or templates and keeps no drafts, so there is no «Attach», no
// assistant, no clock and no draft state. Out of the window only «Template» sends, with the reason, and the reply is
// read only; with the number not connected or no erplora.com, nothing is offered and the reason is said (a number to
// reconnect: MessageComposer.reconnect.test.ts). A refusal keeps the text, and sending it again uses the same key
// (never twice).
import { formatDateTime, InboxComposer, SendLaterButton } from '@erplora/ui/components';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { iconOnly, iconOnlyNamed } from '../../../../base/frontend/__tests__/icon-only';
import { type Control, conversation, NOW, setupComposer as setup } from '../__tests__/composer';
import { click, flush, ionValue, settle } from '../__tests__/mount-inbox';
import TemplateSendModal from './TemplateSendModal.vue';

const mocks = vi.hoisted(() => ({ confirm: vi.fn() }));
vi.mock('@erplora/ui/components', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/components')>()),
  useConfirm: () => ({ confirm: mocks.confirm }),
}));

afterEach(() => mocks.confirm.mockReset());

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
    expect(s.wrapper.emitted('written')).toHaveLength(1);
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

  it('a failed send keeps the text and says why with «Retry», which goes with the same key', async () => {
    const s = await setup();
    s.answer(503, { error: { code: 'service_unavailable', message: 'The hub did not answer.' } });
    await ionValue(s.text(), 'Hola', 'ionInput');
    await click(s.send());
    await flush();
    const error = s.find('whatsapp-inbox-composer-error');
    expect(error.text()).toContain('Couldn’t send. What you wrote is still here.');
    expect(error.text()).toContain('The hub did not answer.');
    expect(s.text().value).toBe('Hola');
    // The hub may have kept it: the same text goes with the same key, so it is never sent twice.
    s.answer(201, { id: 'm9', status: 'queued' });
    await click(s.inDoc('whatsapp-inbox-composer-retry'));
    await flush();
    expect(s.sent()[1].body).toMatchObject({ text: 'Hola' });
    expect(s.key(1)).toBe(s.key(0));
    expect(s.find('whatsapp-inbox-composer-error').exists()).toBe(false);
    // Once the hub took it, the next message gets a key of its own, even with the same words.
    await ionValue(s.text(), 'Hola', 'ionInput');
    await click(s.send());
    await flush();
    expect(s.key(2)).not.toBe(s.key(0));
  });

  it('another answer written after a send that may have been kept goes with a key of its own, the same on its retry', async () => {
    const s = await setup();
    s.answer(503, { error: { code: 'service_unavailable', message: 'The hub did not answer.' } });
    await ionValue(s.text(), 'Cerramos a las 2', 'ionInput');
    await click(s.send());
    await flush();
    // The hub may have kept that one: what is written now is another message, which the hub sends too.
    await ionValue(s.text(), 'Y vendemos champú', 'ionInput');
    s.answer(503, { error: { code: 'service_unavailable', message: 'The hub did not answer.' } });
    await click(s.inDoc('whatsapp-inbox-composer-retry'));
    await flush();
    s.answer(201, { id: 'm9', status: 'queued' });
    await click(s.inDoc('whatsapp-inbox-composer-retry'));
    await flush();
    expect(s.sent().map((call) => (call.body as { text: string }).text)).toEqual(['Cerramos a las 2', 'Y vendemos champú', 'Y vendemos champú']);
    expect(s.key(1)).not.toBe(s.key(0));
    expect(s.key(2)).toBe(s.key(1));
    expect(s.text().value).toBe('');
  });

  it('Ctrl+Enter sends', async () => {
    const s = await setup();
    s.answer(201, { id: 'm9' });
    await ionValue(s.text(), 'Hola', 'ionInput');
    s.text().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }));
    await flush();
    expect(s.sent()).toHaveLength(1);
  });

  it('after 24 hours only a template is sent: the reply is read only, with nothing inviting to write, and it says why', async () => {
    // The business wrote last: what counts is that the customer did write, however long ago.
    const s = await setup({ last_message_direction: 'outbound', window_open: false, window_expires_at: '2026-10-14T09:00:00Z' });
    expect(s.find('whatsapp-inbox-composer-closed').text()).toContain('More than 24 hours have passed');
    expect(s.find('whatsapp-inbox-composer-window').exists()).toBe(false);
    expect(s.text()).toMatchObject({ readonly: true, placeholder: '' });
    expect(s.send().disabled).toBe(true);
    expect((s.inDoc('whatsapp-inbox-composer-discard') as Control).disabled).toBe(true);
    s.text().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }));
    await flush();
    expect(s.sent()).toEqual([]);
    expect((s.inDoc('whatsapp-inbox-composer-template') as Control).disabled).toBe(false);
  });

  it.each([
    [
      'en',
      "This customer hasn't written to you yet: WhatsApp only lets you write to them first with an approved template. Once they reply, you can write to them freely for 24 hours.",
    ],
    [
      'es',
      'Este cliente todavía no te ha escrito: WhatsApp solo deja escribirle primero con una plantilla aprobada. Cuando conteste podrás escribirle libremente durante 24 horas.',
    ],
  ] as const)('a customer who never wrote is said as such (%s), never as 24 hours gone by; only a template is sent', async (locale, notice) => {
    const s = await setup({ last_inbound_at: null, last_message_direction: 'outbound', window_open: false, window_expires_at: null }, locale);
    expect(s.find('whatsapp-inbox-composer-closed').text()).toBe(notice);
    expect(s.text()).toMatchObject({ readonly: true, placeholder: '' });
    expect(s.send().disabled).toBe(true);
    expect((s.inDoc('whatsapp-inbox-composer-template') as Control).disabled).toBe(false);
  });

  it('a window that runs out on screen closes the reply: what was written stays in sight, read only, and is not sent', async () => {
    // Only the component's timer and its clock are faked: the harness still settles on real time.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'], shouldAdvanceTime: true });
    vi.setSystemTime(NOW);
    try {
      const s = await setup({ window_expires_at: new Date(NOW.getTime() + 60_000).toISOString() });
      expect(s.find('whatsapp-inbox-composer-closed').exists()).toBe(false);
      await ionValue(s.text(), 'Sí, a las 10', 'ionInput');
      expect(s.text().readonly).toBe(false);
      expect(s.send().disabled).toBe(false);
      vi.advanceTimersByTime(61_000);
      await settle();
      expect(s.find('whatsapp-inbox-composer-closed').text()).toContain('More than 24 hours have passed');
      expect(s.text()).toMatchObject({ value: 'Sí, a las 10', readonly: true, placeholder: '' });
      expect(s.send().disabled).toBe(true);
      expect((s.inDoc('whatsapp-inbox-composer-template') as Control).disabled).toBe(false);
      s.text().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }));
      await flush();
      expect(s.sent()).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('with the number not connected nothing is offered, the reply is read only and the reason is said', async () => {
    const s = await setup({ can_send: false, send_blocked: 'not_connected' });
    expect(s.find('whatsapp-inbox-composer-blocked').text()).toContain('WhatsApp is not connected');
    // It is connected (or reconnected) in the inbox's own Settings (WHATSAPP_INBOX-F01, F02), not in erplora.com.
    expect(s.find('whatsapp-inbox-composer-blocked').text()).toContain('in Settings');
    expect(s.find('whatsapp-inbox-composer-blocked').text()).not.toContain('erplora.com');
    expect(s.find('whatsapp-inbox-composer-blocked').attributes('data-code')).toBe('not_connected');
    expect(s.find('whatsapp-inbox-composer-closed').exists()).toBe(false);
    expect(s.text()).toMatchObject({ readonly: true, placeholder: '' });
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
    modal.vm.$emit('sent');
    expect(s.wrapper.emitted('written')).toHaveLength(1);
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

describe('MessageComposer: moving to another conversation while something is on its way', () => {
  const late = () => {
    const answers: Array<(response: Response) => void> = [];
    return { answers, hold: () => new Promise<Response>((resolve) => answers.push(resolve)) };
  };
  const REFUSED = { error: { code: 'service_unavailable', message: 'The hub did not answer.' } };

  it('a reply that fails late says nothing in the new conversation, which is not held «Sending»', async () => {
    const s = await setup();
    const { answers, hold } = late();
    s.net.onApi(hold);
    await ionValue(s.text(), 'Hola', 'ionInput');
    await click(s.send());
    await s.wrapper.setProps({ conversation: conversation({ id: 'c2' }) });
    await settle();
    expect(s.text().readonly).toBe(false);
    expect(s.find('whatsapp-inbox-composer-send').attributes('aria-label')).toBe('Send');
    await ionValue(s.text(), 'Otra cosa', 'ionInput');
    expect(s.send().disabled).toBe(false);
    answers[0](Response.json(REFUSED, { status: 503 }));
    await settle();
    expect(s.find('whatsapp-inbox-composer-error').exists()).toBe(false);
    expect(s.text()).toMatchObject({ value: 'Otra cosa', readonly: false });
  });

  it('a reply that arrives late neither empties the new conversation’s text nor changes the key its retry goes with', async () => {
    const s = await setup();
    const { answers, hold } = late();
    let calls = 0;
    s.net.onApi(() => {
      calls += 1;
      if (calls === 1) return hold();
      return calls === 2 ? Response.json(REFUSED, { status: 503 }) : Response.json({ id: 'm2', status: 'queued' }, { status: 201 });
    });
    await ionValue(s.text(), 'Hola', 'ionInput');
    await click(s.send());
    await s.wrapper.setProps({ conversation: conversation({ id: 'c2' }) });
    await settle();
    await ionValue(s.text(), 'Otra cosa', 'ionInput');
    await click(s.send());
    await flush();
    expect(s.find('whatsapp-inbox-composer-error').exists()).toBe(true);
    answers[0](Response.json({ id: 'm1', status: 'queued' }, { status: 201 }));
    await settle();
    expect(s.text().value).toBe('Otra cosa');
    expect(s.find('whatsapp-inbox-composer-error').exists()).toBe(true);
    await click(s.inDoc('whatsapp-inbox-composer-retry'));
    await flush();
    expect(s.sent().map((call) => (call.body as { id: string }).id)).toEqual(['c1', 'c2', 'c2']);
    expect(s.key(2)).toBe(s.key(1));
    expect(s.key(1)).not.toBe(s.key(0));
  });

  it('a note that arrives late does not empty the one being written in the new conversation', async () => {
    const s = await setup();
    const { answers, hold } = late();
    s.net.onApi(hold);
    await ionValue(s.inDoc('whatsapp-inbox-composer-mode'), 'note');
    await ionValue(s.inDoc('whatsapp-inbox-composer-note'), 'Llamar mañana', 'ionInput');
    await click(s.inDoc('whatsapp-inbox-composer-add-note'));
    await s.wrapper.setProps({ conversation: conversation({ id: 'c2' }) });
    await settle();
    await ionValue(s.inDoc('whatsapp-inbox-composer-note'), 'Prefiere las tardes', 'ionInput');
    expect((s.inDoc('whatsapp-inbox-composer-add-note') as Control).disabled).toBe(false);
    answers[0](Response.json({ id: 'n1' }, { status: 201 }));
    await settle();
    expect((s.inDoc('whatsapp-inbox-composer-note') as Control).value).toBe('Prefiere las tardes');
    expect(s.find('whatsapp-inbox-composer-note-error').exists()).toBe(false);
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

  it('writes a note for the team, also when nothing can be sent: out of the window or with the number not connected', async () => {
    for (const over of [{ window_open: false, window_expires_at: '2026-10-14T09:00:00Z' }, { can_send: false, send_blocked: 'not_connected' as const }]) {
      const s = await setup(over);
      const mode = s.inDoc('whatsapp-inbox-composer-mode') as Control;
      expect(mode.disabled, JSON.stringify(over)).toBe(false);
      await ionValue(mode, 'note');
      const note = s.inDoc('whatsapp-inbox-composer-note') as Control;
      expect(note.placeholder).toBe('Write a note only the team sees…');
      const add = s.inDoc('whatsapp-inbox-composer-add-note') as Control;
      expect(add.disabled).toBe(true);
      s.answer(201, { id: 'n1' });
      await ionValue(note, 'Llamar mañana', 'ionInput');
      await click(add);
      await flush();
      expect(s.sent()).toEqual([{ method: 'POST', path: '/api/whatsapp_inbox/notes', query: {}, body: { id: 'c1', text: 'Llamar mañana', attempt_key: expect.stringMatching(/^note-/) } }]);
      expect((s.inDoc('whatsapp-inbox-composer-note') as Control).value).toBe('');
      expect(s.wrapper.emitted('written')).toHaveLength(1);
    }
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
