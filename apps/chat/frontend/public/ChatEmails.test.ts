// ChatEmails (CHAT-F18): under the conversation, whether the customer gets each answer by email, with «Get them again»
// once they stopped them; and the question the link to stop them opens, in place, which changes nothing until it is
// confirmed.
import { ApiError } from '@erplora/ui/sdk';
import { describe, expect, it } from 'vitest';

import { mountPage } from '../__tests__/mount-page';
import ChatEmails from './ChatEmails.vue';

const BUSY = new ApiError(503, 'base.hub_busy', 'The business is busy. Try again in a moment.');

async function emails(props: Record<string, unknown> = {}, locale = 'en') {
  return mountPage(ChatEmails, { props: { emails: true, asking: false, pending: false, error: null, ...props }, locale });
}

describe('ChatEmails', () => {
  it('says the customer gets each answer by email, and offers nothing else', async () => {
    const s = await emails();
    expect(s.text('chat-emails')).toBe('We send each answer to your email.');
    expect([s.find('chat-emails-resume').exists(), s.find('chat-emails-ask').exists()]).toEqual([false, false]);
  });

  it('says the customer gets none, and «Get them again» asks for them', async () => {
    const s = await emails({ emails: false });
    expect(s.text('chat-emails')).toContain('You get no emails from this conversation.');
    expect(s.text('chat-emails-resume')).toBe('Get them again');
    await s.press('chat-emails-resume');
    expect(s.wrapper.emitted('resume')).toHaveLength(1);
  });

  it('cannot ask for them twice while the first is on its way', async () => {
    const s = await emails({ emails: false, pending: true });
    expect(s.find('chat-emails-resume').attributes('disabled')).toBeDefined();
  });

  it('says why they could not be asked for again, above the line', async () => {
    const s = await emails({ emails: false, error: BUSY });
    const notice = s.find('chat-emails-error');
    expect([notice.text(), notice.attributes('role')]).toEqual([BUSY.message, 'alert']);
    expect(notice.element.compareDocumentPosition(s.find('chat-emails-resume').element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('says nothing until the conversation says', async () => {
    expect((await emails({ emails: null })).find('chat-emails').exists()).toBe(false);
  });

  it('asks before stopping them, with the keyboard on the answer, and each answer only says what was chosen', async () => {
    const s = await emails({ asking: true });
    const question = s.find('chat-emails-ask');
    expect([question.attributes('role'), question.attributes('aria-label')]).toEqual([
      'alertdialog',
      'Stop getting emails from this conversation?',
    ]);
    expect(document.activeElement).toBe(s.find('chat-emails-ask-submit').element);
    expect([s.text('chat-emails-ask-submit'), s.text('chat-emails-ask-cancel')]).toEqual(['Stop getting them', 'Cancel']);
    await s.press('chat-emails-ask-submit');
    expect(s.wrapper.emitted('stop')).toHaveLength(1);
    await s.press('chat-emails-ask-cancel');
    expect(s.wrapper.emitted('cancel')).toHaveLength(1);
  });

  it('cannot stop them twice while the first is on its way', async () => {
    const s = await emails({ asking: true, pending: true });
    expect(s.find('chat-emails-ask-submit').attributes('disabled')).toBeDefined();
  });

  it('says why they could not be stopped inside the question, not under the conversation', async () => {
    const s = await emails({ asking: true, error: BUSY });
    expect(s.text('chat-emails-ask')).toContain(BUSY.message);
    expect(s.find('chat-emails-error').exists()).toBe(false);
  });

  it('speaks Spanish', async () => {
    const s = await emails({ emails: false }, 'es');
    expect(s.text('chat-emails')).toContain('No recibes correos de esta conversación.');
    expect(s.text('chat-emails-resume')).toBe('Volver a recibirlos');
    const on = await emails({ asking: true }, 'es');
    expect(on.text('chat-emails')).toBe('Te mandamos cada respuesta a tu correo.');
    expect(on.find('chat-emails-ask').attributes('aria-label')).toBe('¿Dejar de recibir correos de esta conversación?');
    expect([on.text('chat-emails-ask-submit'), on.text('chat-emails-ask-cancel')]).toEqual(['Dejar de recibirlos', 'Cancelar']);
  });
});
