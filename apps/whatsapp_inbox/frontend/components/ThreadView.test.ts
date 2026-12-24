// The thread of a conversation (WHATSAPP_INBOX-F05, F06, F08, F34, F36): oldest first, the customer's
// messages on the left and the business's on the right with their delivery status, the owner's replies
// from the phone marked, photos and voice notes from erplora.com in their bubble (the rest, and what does not
// load, opened there), internal notes in their own colour with
// «Delete note» for whoever may; «View earlier», «No messages yet.», «Loading…» and the error.
import type { SessionMe } from '@erplora/ui/shell';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { click, EMPLOYEE, mountInbox } from '../__tests__/mount-inbox';
import type { MessageOut } from '../operations/messages';
import type { NoteOut } from '../operations/notes';
import ThreadView from './ThreadView.vue';

const NOW = new Date('2026-10-15T10:00:00Z');

const message = (over: Partial<MessageOut> = {}): MessageOut => ({
  id: 'm1',
  conversation_id: 'c1',
  direction: 'inbound',
  origin: 'customer',
  source: 'live',
  kind: 'text',
  body: 'Hola, ¿tenéis hora mañana?',
  media_url: '',
  media_mime_type: '',
  media_filename: '',
  media_caption: '',
  template_name: '',
  status: 'received',
  error_code: '',
  error_message: '',
  wa_message_id: 'wamid.1',
  reply_to: '',
  reply_id: '',
  sent_by_name: '',
  sent_at: '2026-10-15T09:00:00Z',
  status_at: null,
  ...over,
});
const note = (over: Partial<NoteOut> = {}): NoteOut => ({
  id: 'n1',
  conversation_id: 'c1',
  text: 'Alérgica al tinte',
  author_id: '01a16000-0000-7000-8000-0000000000b1',
  author_name: 'Ana',
  created_at: '2026-10-15T09:30:00Z',
  can_delete: true,
  ...over,
});

async function setup(props: Record<string, unknown>, locale: 'en' | 'es' = 'en', session?: SessionMe) {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  const m = await mountInbox(ThreadView, {
    props: { messages: [], notes: [], loading: false, hasMore: false, now: NOW, ...props },
    locale,
    session,
  });
  vi.useRealTimers();
  const bubbles = () => m.wrapper.findAll('[data-testid="whatsapp-inbox-message"], [data-testid="whatsapp-inbox-note"]');
  return { ...m, bubbles };
}

describe('ThreadView', () => {
  it("tells each message on the business's clock (hub#779)", async () => {
    const s = await setup({ messages: [message()] });
    await s.live();
    await s.result('base.business.get', { timezone: 'Atlantic/Canary' });
    // 09:00 UTC is 10:00 in the Canaries in October (UTC+1), 11:00 in Madrid.
    expect(s.bubbles()[0].text()).toContain('10:00');
  });

  it('paints messages and notes oldest first, each on its side', async () => {
    const s = await setup({
      messages: [
        message({ id: 'm2', direction: 'outbound', origin: 'hub', status: 'read', body: 'Sí, a las 10', sent_by_name: 'Luis', sent_at: '2026-10-15T09:45:00Z' }),
        message(),
      ],
      notes: [note()],
    });
    const bubbles = s.bubbles();
    expect(bubbles.map((b) => b.attributes('data-side'))).toEqual(['inbound', 'note', 'outbound']);
    expect(bubbles[0].text()).toContain('Hola, ¿tenéis hora mañana?');
    expect(bubbles[1].text()).toContain('Internal note');
    expect(bubbles[1].text()).toContain('Ana');
    expect(bubbles[2].text()).toContain('Read');
    expect(bubbles[2].text()).toContain('Luis');
  });

  it('marks what the owner wrote from the phone, and says why a message was not delivered', async () => {
    const s = await setup({
      messages: [
        message({ id: 'e', direction: 'outbound', origin: 'phone_app', status: 'sent', body: 'Desde el móvil' }),
        message({ id: 'f', direction: 'outbound', origin: 'hub', status: 'failed', error_message: 'Re-engagement message', sent_at: '2026-10-15T09:10:00Z' }),
      ],
    });
    const [echo, failed] = s.bubbles();
    expect(echo.find('[data-testid="whatsapp-inbox-message-from-phone"]').text()).toBe('From the phone');
    expect(failed.find('[data-testid="whatsapp-inbox-message-status"]').text()).toBe('Not delivered');
    expect(failed.text()).toContain("Meta's reason: Re-engagement message");
  });

  it('a template Meta refused for want of a payment method says the Hub’s words as they come, never as Meta’s reason (WHATSAPP_INBOX-F33)', async () => {
    for (const [locale, said] of [
      ['en', 'Meta needs a payment method on your WhatsApp Business account to send templates. Add one in Meta Business Suite.'],
      ['es', 'Meta necesita un método de pago en tu cuenta de WhatsApp Business para enviar plantillas. Añádelo en Meta Business Suite.'],
    ] as const) {
      // The server says it in the reader's language: the thread shows it whole, without «Meta's reason».
      const unpaid = message({ id: 'p', direction: 'outbound', origin: 'hub', status: 'failed', error_code: '131042', error_message: said });
      const s = await setup({ messages: [unpaid] }, locale);
      const error = s.bubbles()[0].find('[data-testid="whatsapp-inbox-message-error"]');
      expect(error.attributes('data-code'), locale).toBe('131042');
      expect(error.text(), locale).toBe(said);
      expect(s.bubbles()[0].text(), locale).not.toMatch(/Meta's reason|Motivo de Meta/);
    }
  });

  it('a send erplora.com refused because the business has no number there says it in the Hub’s words, never as Meta’s reason (WHATSAPP_INBOX-F34)', async () => {
    const unconnected = message({
      id: 'n',
      direction: 'outbound',
      origin: 'hub',
      status: 'failed',
      error_code: 'whatsapp_inbox.channel_not_connected',
      error_message: "WhatsApp is not connected. Connect the business's number in Settings to receive and send messages.",
    });
    for (const [locale, said] of [
      ['en', 'WhatsApp is not connected: connect the number in Settings to send.'],
      ['es', 'WhatsApp no está conectado: conecta el número en Ajustes para enviar.'],
    ] as const) {
      const s = await setup({ messages: [unconnected] }, locale);
      const error = s.bubbles()[0].find('[data-testid="whatsapp-inbox-message-error"]');
      expect(error.attributes('data-code'), locale).toBe('whatsapp_inbox.channel_not_connected');
      expect(error.text(), locale).toBe(said);
      expect(s.bubbles()[0].text(), locale).not.toMatch(/Meta's reason|Motivo de Meta/);
    }
  });

  describe('a send refused because WhatsApp’s permission expired (WHATSAPP_INBOX-F34, F02)', () => {
    const expired = message({
      id: 'x',
      direction: 'outbound',
      origin: 'hub',
      status: 'failed',
      wa_message_id: null,
      error_code: 'whatsapp_inbox.reconnect_needed',
      error_message: "WhatsApp's permission for your number expired: connect it again.",
    });
    const why = (s: Awaited<ReturnType<typeof setup>>) => s.bubbles()[0].find('[data-testid="whatsapp-inbox-message-error"]');
    const reconnect = (s: Awaited<ReturnType<typeof setup>>) => s.bubbles()[0].find('[data-testid="whatsapp-inbox-message-reconnect"]');

    it('says «Needs reconnecting», as «Your number» does, with «Reconnect» to Settings and no «Retry»', async () => {
      for (const [locale, said, action] of [
        ['en', 'Needs reconnecting', 'Reconnect'],
        ['es', 'Hay que reconectar', 'Volver a conectar'],
      ] as const) {
        const s = await setup({ messages: [expired], reconnectNeeded: true }, locale);
        expect(s.bubbles()[0].find('[data-testid="whatsapp-inbox-message-status"]').text(), locale).toBe(
          locale === 'en' ? 'Not delivered' : 'No entregado',
        );
        expect(why(s).attributes('data-code'), locale).toBe('whatsapp_inbox.reconnect_needed');
        expect(why(s).text(), locale).toContain(said);
        expect(reconnect(s).text(), locale).toBe(action);
        expect(s.bubbles()[0].text(), locale).not.toMatch(/Meta's reason|Motivo de Meta|OAuth/);
        expect(s.bubbles()[0].find('[data-testid="whatsapp-inbox-message-retry"]').exists(), locale).toBe(false);
        await click(reconnect(s).element);
        expect(s.router.currentRoute.value.path, locale).toBe('/whatsapp_inbox/settings');
      }
    });

    it('whoever cannot configure sees only the reason', async () => {
      const s = await setup({ messages: [expired], reconnectNeeded: true }, 'en', EMPLOYEE);
      expect(why(s).text()).toContain('Needs reconnecting');
      expect(reconnect(s).exists()).toBe(false);
    });

    it('once the number is back, the bubble keeps only what happened to that message', async () => {
      for (const [locale, said] of [
        ['en', "WhatsApp's permission for your number had expired."],
        ['es', 'El permiso de WhatsApp para tu número había caducado.'],
      ] as const) {
        const s = await setup({ messages: [expired], reconnectNeeded: false }, locale);
        expect(why(s).text(), locale).toBe(said);
        expect(reconnect(s).exists(), locale).toBe(false);
        expect(s.bubbles()[0].text(), locale).not.toMatch(/Needs reconnecting|Hay que reconectar/);
      }
    });
  });

  // The installed app opens nothing on a `_blank` link; its system browser does (`open_external_url`).
  it('in the installed app, an attachment and a photo open in the system browser', async () => {
    const invoke = vi.fn(async () => undefined);
    (window as { __TAURI__?: unknown }).__TAURI__ = { core: { invoke } };
    try {
      const s = await setup({
        messages: [
          message({ id: 'm1', kind: 'document', body: '', media_url: 'https://erplora.com/whatsapp/media/abc', media_mime_type: 'application/pdf', media_filename: 'presupuesto.pdf' }),
          message({ id: 'm2', kind: 'image', body: '', media_url: 'https://erplora.com/whatsapp/media/photo', media_mime_type: 'image/jpeg' }),
        ],
      });
      for (const [link, url] of [
        [s.wrapper.find('[data-testid="whatsapp-inbox-message-media"] a:not(.wa-bubble__photo)'), 'https://erplora.com/whatsapp/media/abc'],
        [s.wrapper.find('a.wa-bubble__photo'), 'https://erplora.com/whatsapp/media/photo'],
      ] as const) {
        const tap = new MouseEvent('click', { bubbles: true, cancelable: true });
        link.element.dispatchEvent(tap);
        await vi.waitFor(() => expect(invoke).toHaveBeenCalledWith('open_external_url', { url }));
        expect(tap.defaultPrevented).toBe(true);
      }
    } finally {
      delete (window as { __TAURI__?: unknown }).__TAURI__;
    }
  });

  it('opens an attachment at erplora.com in a new tab, named by its kind, file and caption', async () => {
    const s = await setup({
      messages: [
        message({ kind: 'document', body: '', media_url: 'https://erplora.com/whatsapp/media/abc', media_mime_type: 'application/pdf', media_filename: 'presupuesto.pdf', media_caption: 'El presupuesto' }),
      ],
    });
    const media = s.find('whatsapp-inbox-message-media');
    expect(media.text()).toContain('Document');
    expect(media.text()).toContain('presupuesto.pdf');
    expect(media.text()).toContain('El presupuesto');
    const link = media.find('a');
    expect(link.attributes()).toMatchObject({ href: 'https://erplora.com/whatsapp/media/abc', target: '_blank', rel: 'noopener noreferrer' });
    expect(link.text()).toBe('Open the attachment');
  });

  it('a message without text nor attachment says its type in the reader’s language; a template says its name', async () => {
    const s = await setup({
      messages: [
        message({ id: 'l', kind: 'location', body: '' }),
        message({ id: 'p', kind: 'media_placeholder', body: '', sent_at: '2026-10-15T09:05:00Z' }),
        message({ id: 'x', kind: 'some_new_type', body: '', sent_at: '2026-10-15T09:06:00Z' }),
        message({ id: 't', kind: 'template', template_name: 'recordatorio', direction: 'outbound', origin: 'hub', status: 'sent', sent_at: '2026-10-15T09:20:00Z' }),
      ],
    });
    const [location, placeholder, unknown, template] = s.bubbles();
    expect(location.find('[data-testid="whatsapp-inbox-message-kind"]').text()).toBe('Location');
    expect(placeholder.find('[data-testid="whatsapp-inbox-message-kind"]').text()).toBe('Attachment on its way');
    expect(unknown.find('[data-testid="whatsapp-inbox-message-kind"]').text()).toBe('A message WhatsApp does not show here');
    expect(template.text()).toContain('Template: recordatorio');
    const es = await setup({ messages: [message({ id: 'c', kind: 'contacts', body: '' })] }, 'es');
    expect(es.find('whatsapp-inbox-message-kind').text()).toBe('Contacto');
  });

  it('a template sent with a photo, video or document header names its file (WHATSAPP_INBOX-F33)', async () => {
    const sent = (id: string, mime: string, name: string) =>
      message({ id, kind: 'template', template_name: 'oferta', direction: 'outbound', origin: 'hub', status: 'sent', body: '¡Hola Ana!', media_mime_type: mime, media_filename: name });
    for (const [locale, photo, doc] of [
      ['en', 'Photo · carta.jpg', 'Document · carta.pdf'],
      ['es', 'Foto · carta.jpg', 'Documento · carta.pdf'],
    ] as const) {
      const s = await setup({ messages: [sent('a', 'image/jpeg', 'carta.jpg'), { ...sent('b', 'application/pdf', 'carta.pdf'), sent_at: '2026-10-15T09:21:00Z' }] }, locale);
      const [withPhoto, withDocument] = s.bubbles();
      expect(withPhoto.find('[data-testid="whatsapp-inbox-message-header-file"]').text(), locale).toBe(photo);
      expect(withDocument.find('[data-testid="whatsapp-inbox-message-header-file"]').text(), locale).toBe(doc);
      expect(withPhoto.text()).toContain('¡Hola Ana!');
    }
  });

  it('a reaction is not a bubble: it sits on the message it answers', async () => {
    const s = await setup({
      messages: [message({ id: 'r', kind: 'reaction', body: '👍', reply_to: 'wamid.1', sent_at: '2026-10-15T09:10:00Z' }), message()],
    });
    expect(s.bubbles()).toHaveLength(1);
    expect(s.find('whatsapp-inbox-message-reaction').text()).toBe('👍');
  });

  it('a message that has not left says «Sending…»; one without a final answer offers «Retry»', async () => {
    const s = await setup({
      messages: [
        message({ id: 'q', direction: 'outbound', origin: 'hub', status: 'queued', wa_message_id: null }),
        message({
          id: 'u',
          direction: 'outbound',
          origin: 'hub',
          status: 'sending',
          wa_message_id: null,
          error_code: 'whatsapp_inbox.saas_unreachable',
          error_message: 'erplora.com did not answer: the message has not left. Try again.',
          sent_at: '2026-10-15T09:10:00Z',
        }),
      ],
    });
    const [queued, stuck] = s.bubbles();
    expect(queued.find('[data-testid="whatsapp-inbox-message-status"]').text()).toBe('Sending…');
    expect(queued.find('[data-testid="whatsapp-inbox-message-retry"]').exists()).toBe(false);
    expect(stuck.find('[data-testid="whatsapp-inbox-message-status"]').text()).toBe('Not sent');
    expect(stuck.text()).toContain('erplora.com did not answer');
    await click(stuck.find('[data-testid="whatsapp-inbox-message-retry"]').element);
    expect(s.wrapper.emitted('retry')).toEqual([[expect.objectContaining({ id: 'u' })]]);
  });

  it('opens only attachments served over https', async () => {
    const s = await setup({
      messages: [message({ kind: 'image', body: '', media_url: 'http://evil.example/x.jpg', media_mime_type: 'image/jpeg' })],
    });
    expect(s.find('whatsapp-inbox-message-media').text()).toContain('Photo');
    expect(s.find('whatsapp-inbox-message-media').find('a').exists()).toBe(false);
    expect(s.find('whatsapp-inbox-message-media').find('img').exists()).toBe(false);
  });

  // WHATSAPP_INBOX-F06: what erplora.com serves is shown in the thread itself (the Hub's CSP allows its origin).
  const PHOTO = 'https://erplora.com/whatsapp/media/photo-1';
  const VOICE = 'https://erplora.com/whatsapp/media/voice-1';

  it('paints a photo inside its bubble, described for a screen reader, opening full size in a new tab', async () => {
    const s = await setup({
      messages: [
        message({ id: 'p', kind: 'image', body: '', media_url: PHOTO, media_mime_type: 'image/jpeg', media_caption: 'Así lo quiero' }),
        message({ id: 'q', kind: 'image', body: '', media_url: `${PHOTO}b`, media_mime_type: 'image/jpeg', sent_at: '2026-10-15T09:01:00Z' }),
      ],
    });
    const [withCaption, bare] = s.wrapper.findAll('[data-testid="whatsapp-inbox-message-image"]');
    expect(withCaption.element.tagName).toBe('IMG');
    expect(withCaption.attributes()).toMatchObject({ src: PHOTO, alt: 'Así lo quiero', loading: 'lazy' });
    expect(bare.attributes('alt')).toBe('Photo');
    const link = withCaption.element.closest('a');
    expect(link?.getAttribute('href')).toBe(PHOTO);
    expect(link?.getAttribute('target')).toBe('_blank');
    expect(link?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(s.wrapper.find('[data-testid="whatsapp-inbox-message-media-error"]').exists()).toBe(false);
  });

  it('gives a voice note its player; a video or a document keeps «Open the attachment»', async () => {
    const s = await setup({
      messages: [
        message({ id: 'v', kind: 'audio', body: '', media_url: VOICE, media_mime_type: 'audio/ogg; codecs=opus' }),
        message({ id: 'd', kind: 'document', body: '', media_url: `${PHOTO}.pdf`, media_mime_type: 'application/pdf', sent_at: '2026-10-15T09:01:00Z' }),
        message({ id: 'w', kind: 'video', body: '', media_url: `${PHOTO}.mp4`, media_mime_type: 'video/mp4', sent_at: '2026-10-15T09:02:00Z' }),
      ],
    });
    const [voice, document, video] = s.wrapper.findAll('[data-testid="whatsapp-inbox-message-media"]');
    const player = voice.find('[data-testid="whatsapp-inbox-message-audio"]');
    expect(player.element.tagName).toBe('AUDIO');
    expect(player.attributes()).toMatchObject({ src: VOICE, preload: 'metadata', 'aria-label': 'Voice note' });
    expect(player.attributes()).toHaveProperty('controls');
    expect(voice.find('a').exists()).toBe(false);
    for (const other of [document, video]) {
      expect(other.find('img').exists()).toBe(false);
      expect(other.find('audio').exists()).toBe(false);
      expect(other.find('a').text()).toBe('Open the attachment');
    }
  });

  it('a photo or a voice note that does not load says so, and still offers to open it at erplora.com', async () => {
    const s = await setup({
      messages: [
        message({ id: 'p', kind: 'image', body: '', media_url: PHOTO, media_mime_type: 'image/jpeg' }),
        message({ id: 'v', kind: 'audio', body: '', media_url: VOICE, media_mime_type: 'audio/ogg', sent_at: '2026-10-15T09:01:00Z' }),
      ],
    });
    await s.wrapper.find('[data-testid="whatsapp-inbox-message-image"]').trigger('error');
    await s.wrapper.find('[data-testid="whatsapp-inbox-message-audio"]').trigger('error');
    const [photo, voice] = s.wrapper.findAll('[data-testid="whatsapp-inbox-message-media"]');
    expect(photo.find('img').exists()).toBe(false);
    expect(photo.find('[data-testid="whatsapp-inbox-message-media-error"]').text()).toBe('The image could not be loaded.');
    expect(photo.find('a').attributes()).toMatchObject({ href: PHOTO, target: '_blank' });
    expect(photo.find('a').text()).toBe('Open the attachment');
    expect(voice.find('audio').exists()).toBe(false);
    expect(voice.find('[data-testid="whatsapp-inbox-message-media-error"]').text()).toBe('The voice note could not be loaded.');
    expect(voice.find('a').attributes('href')).toBe(VOICE);
  });

  it('says it in Spanish too', async () => {
    const s = await setup(
      { messages: [message({ id: 'p', kind: 'image', body: '', media_url: PHOTO, media_mime_type: 'image/jpeg' }), message({ id: 'v', kind: 'audio', body: '', media_url: VOICE, media_mime_type: 'audio/ogg', sent_at: '2026-10-15T09:01:00Z' })] },
      'es',
    );
    expect(s.wrapper.find('[data-testid="whatsapp-inbox-message-image"]').attributes('alt')).toBe('Foto');
    expect(s.wrapper.find('[data-testid="whatsapp-inbox-message-audio"]').attributes('aria-label')).toBe('Nota de voz');
    await s.wrapper.find('[data-testid="whatsapp-inbox-message-image"]').trigger('error');
    await s.wrapper.find('[data-testid="whatsapp-inbox-message-audio"]').trigger('error');
    expect(s.wrapper.findAll('[data-testid="whatsapp-inbox-message-media-error"]').map((error) => error.text())).toEqual([
      'No se ha podido cargar la imagen.',
      'No se ha podido cargar la nota de voz.',
    ]);
  });

  it('offers «Delete note» only on the notes the reader may delete, and asks the page', async () => {
    const s = await setup({ notes: [note(), note({ id: 'n2', can_delete: false, created_at: '2026-10-15T09:40:00Z' })] });
    const buttons = s.wrapper.findAll('[data-testid="whatsapp-inbox-note-delete"]');
    expect(buttons).toHaveLength(1);
    await click(buttons[0].element);
    expect(s.wrapper.emitted('deleteNote')).toEqual([[expect.objectContaining({ id: 'n1' })]]);
  });

  it('«View earlier» asks for the previous page', async () => {
    const s = await setup({ messages: [message()], hasMore: true });
    await click(s.find('whatsapp-inbox-thread-earlier').element);
    expect(s.wrapper.emitted('earlier')).toHaveLength(1);
  });

  it('empty, loading and failed', async () => {
    expect((await setup({})).find('whatsapp-inbox-thread-empty').text()).toBe('No messages yet.');
    expect((await setup({ loading: true })).find('whatsapp-inbox-thread-loading').exists()).toBe(true);
    expect((await setup({ loading: true })).find('whatsapp-inbox-thread-empty').exists()).toBe(false);
    expect((await setup({ error: 'Boom' })).find('whatsapp-inbox-thread-error').text()).toContain('Boom');
  });

  it('speaks Spanish', async () => {
    const s = await setup({ messages: [message({ direction: 'outbound', origin: 'hub', status: 'delivered' })] }, 'es');
    expect(s.find('whatsapp-inbox-message-status').text()).toBe('Entregado');
  });
});

describe('ThreadView: where it is looked at (WHATSAPP_INBOX-F05)', () => {
  const rows = (count: number) =>
    Array.from({ length: count }, (_, i) => message({ id: `m${i}`, wa_message_id: `wamid.${i}`, sent_at: new Date(NOW.getTime() - (60 - i) * 60_000).toISOString() }));

  /** A thread of `count` messages in a box of 300 px; `grow` makes it `px` tall and tells it, as a photo that loads. */
  async function looked(count: number) {
    let height = 0;
    let told: (() => void)[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(private readonly callback: () => void) {}
        observe() {
          told.push(this.callback);
        }
        disconnect() {
          told = told.filter((callback) => callback !== this.callback);
        }
      },
    );
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(() => height);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(300);
    height = 1000;
    const s = await setup({ messages: rows(count) });
    const box = s.find('whatsapp-inbox-thread').element as HTMLElement;
    const grow = (px: number) => {
      height = px;
      told.forEach((tell) => tell());
    };
    const goUpTo = (top: number) => {
      box.scrollTop = top;
      box.dispatchEvent(new Event('scroll'));
    };
    return { ...s, box, grow, goUpTo };
  }

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('opens at the last message, also when its messages were there from the start (its link)', async () => {
    expect((await looked(15)).box.scrollTop).toBe(1000);
  });

  it('stays at the last message while a photo loads and pushes it down', async () => {
    const s = await looked(15);
    s.grow(1400);
    expect(s.box.scrollTop).toBe(1400);
  });

  it('leaves whoever went up to read where they are', async () => {
    const s = await looked(15);
    s.goUpTo(200);
    s.grow(1400);
    expect(s.box.scrollTop).toBe(200);
  });

  it('what the business just wrote is shown, wherever the person was reading', async () => {
    const s = await looked(15);
    s.goUpTo(200);
    (s.wrapper.vm as unknown as { stick: () => void }).stick();
    s.grow(1100);
    expect(s.box.scrollTop).toBe(1100);
  });
});
