// What a customer's message answers (WHATSAPP_INBOX-F38, F05): the option she taps is marked as a button or menu reply
// and quotes, in three lines at most, the business's message it answers, as WhatsApp Business shows a reply; one that
// answers nothing the business has in this thread is only marked.
import type { DOMWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { message, setupThread } from '../__tests__/thread-view';

const FRIDAY = 'Hi Ana, your appointment is on Friday 16 at 10:00. Can you come?';
const MONDAY = 'Hi Ana, your appointment is on Monday 19 at 17:30. Can you come?';

const asked = (id: string, body: string, at: string) =>
  message({ id, direction: 'outbound', origin: 'hub', kind: 'template', template_name: 'appointment_reminder', body, status: 'read', wa_message_id: `wamid.${id}`, sent_at: at });
const tapped = (id: string, replyTo: string, at: string, kind = 'button') =>
  message({ id, kind, body: 'Confirm', reply_to: replyTo, reply_id: 'confirm', wa_message_id: `wamid.${id}`, sent_at: at });

const quote = (bubble: DOMWrapper<Element>) => bubble.find('[data-testid="whatsapp-inbox-message-quote"]');
const mark = (bubble: DOMWrapper<Element>) => bubble.find('[data-testid="whatsapp-inbox-message-kind"]');

describe('ThreadView: what a tapped option answers', () => {
  it('with two questions open, each «Confirm» quotes the reminder it answers (hub#4424)', async () => {
    const s = await setupThread({
      messages: [
        tapped('a2', 'wamid.friday', '2026-10-15T09:20:00Z'),
        tapped('a1', 'wamid.monday', '2026-10-15T09:10:00Z'),
        asked('monday', MONDAY, '2026-10-15T08:05:00Z'),
        asked('friday', FRIDAY, '2026-10-15T08:00:00Z'),
      ],
    });
    const [, , first, second] = s.bubbles();
    expect(quote(first).text()).toBe(MONDAY);
    expect(quote(second).text()).toBe(FRIDAY);
    for (const answer of [first, second]) {
      expect(mark(answer).text()).toBe('Button reply');
      expect(answer.find('.wa-bubble__body').text()).toBe('Confirm');
    }
  });

  it('an option chosen from a list is a menu reply and quotes the message with the list', async () => {
    const list = message({ id: 'l', direction: 'outbound', origin: 'hub', body: 'Which day suits you?', status: 'read', wa_message_id: 'wamid.l', sent_at: '2026-10-15T08:00:00Z' });
    const s = await setupThread({ messages: [tapped('a', 'wamid.l', '2026-10-15T09:00:00Z', 'interactive'), list] }, 'es');
    const answer = s.bubbles()[1];
    expect(mark(answer).text()).toBe('Respuesta a un menú');
    expect(quote(answer).text()).toBe('Which day suits you?');
  });

  it("answering nothing of the business's in this thread, it is only marked as a button reply", async () => {
    const own = message({ id: 'own', body: 'Hola', wa_message_id: 'wamid.own', sent_at: '2026-10-15T08:00:00Z' });
    const s = await setupThread(
      { messages: [tapped('elsewhere', 'wamid.OTHER_HUB', '2026-10-15T09:00:00Z'), tapped('hers', 'wamid.own', '2026-10-15T09:05:00Z'), own] },
      'es',
    );
    const [, elsewhere, hers] = s.bubbles();
    for (const answer of [elsewhere, hers]) {
      expect(mark(answer).text()).toBe('Respuesta de botón');
      expect(quote(answer).exists()).toBe(false);
    }
  });

  it("a message of the business without text is quoted by what it is; one she writes back to it, too", async () => {
    const photo = message({ id: 'p', direction: 'outbound', origin: 'hub', kind: 'image', body: '', media_url: 'https://erplora.com/m/p.jpg', media_mime_type: 'image/jpeg', status: 'read', wa_message_id: 'wamid.p', sent_at: '2026-10-15T08:00:00Z' });
    const reply = message({ id: 'r', body: 'Me encanta', reply_to: 'wamid.p', wa_message_id: 'wamid.r', sent_at: '2026-10-15T09:00:00Z' });
    const s = await setupThread({ messages: [reply, photo] });
    const answer = s.bubbles()[1];
    expect(quote(answer).text()).toBe('Photo');
    expect(mark(answer).exists()).toBe(false);
  });
});
