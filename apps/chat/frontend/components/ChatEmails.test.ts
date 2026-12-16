// ChatEmails (CHAT-F18): under the conversation, whether the customer gets each answer by email, with «Get them again»
// once they stopped them; and the question the link to stop them opens, which changes nothing until it is confirmed.
import { ConfirmDialog } from '@erplora/ui/components';
import { ApiError } from '@erplora/ui/sdk';
import { describe, expect, it } from 'vitest';

import { mountChat, settle, VISITOR } from '../__tests__/mount-chat';
import ChatEmails from './ChatEmails.vue';

const BUSY = new ApiError(503, 'base.hub_busy', 'The business is busy. Try again in a moment.');

async function emails(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  const m = await mountChat(ChatEmails, {
    props: { emails: true, asking: false, pending: false, error: null, ...props },
    session: VISITOR,
    locale,
  });
  await settle();
  const press = async (testid: string) => {
    (m.inDoc(testid) as HTMLElement).click();
    await settle();
  };
  return { ...m, press };
}

describe('ChatEmails', () => {
  it('says the customer gets each answer by email, and offers nothing else', async () => {
    const s = await emails();
    expect(s.find('chat-emails').text()).toBe('We send each answer to your email.');
    expect(s.find('chat-emails-resume').exists()).toBe(false);
    expect(s.wrapper.findComponent(ConfirmDialog).props('open')).toBe(false);
  });

  it('says the customer gets none, and «Get them again» asks for them', async () => {
    const s = await emails({ emails: false });
    expect(s.find('chat-emails').text()).toContain('You get no emails from this conversation.');
    expect(s.find('chat-emails-resume').text()).toBe('Get them again');
    await s.press('chat-emails-resume');
    expect(s.wrapper.emitted('resume')).toHaveLength(1);
  });

  it('cannot ask for them twice while the first is on its way', async () => {
    const s = await emails({ emails: false, pending: true });
    expect((s.inDoc('chat-emails-resume') as HTMLElement & { disabled?: boolean }).disabled).toBe(true);
  });

  it('says why they could not be asked for again, above the line', async () => {
    const s = await emails({ emails: false, error: BUSY });
    const notice = s.find('chat-emails-error');
    expect(notice.text()).toContain(BUSY.message);
    expect(notice.element.compareDocumentPosition(s.find('chat-emails-resume').element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('says nothing until the conversation says', async () => {
    const s = await emails({ emails: null });
    expect(s.find('chat-emails').exists()).toBe(false);
  });

  it('asks before stopping them, and «Stop getting them» or «Cancel» only says what was chosen', async () => {
    const s = await emails({ asking: true });
    const dialog = s.inDoc('chat-emails-ask');
    expect(s.wrapper.findComponent(ConfirmDialog).props('open')).toBe(true);
    expect(dialog?.getAttribute('aria-label')).toBe('Stop getting emails from this conversation?');
    expect(s.inDoc('chat-emails-ask-submit')?.textContent?.trim()).toBe('Stop getting them');
    expect(s.inDoc('chat-emails-ask-cancel')?.textContent?.trim()).toBe('Cancel');
    await s.press('chat-emails-ask-submit');
    expect(s.wrapper.emitted('stop')).toHaveLength(1);
    await s.press('chat-emails-ask-cancel');
    expect(s.wrapper.emitted('cancel')).toHaveLength(1);
  });

  it('says why they could not be stopped inside the question, not under the conversation', async () => {
    const s = await emails({ asking: true, error: BUSY });
    expect(s.inDoc('chat-emails-ask')?.textContent).toContain(BUSY.message);
    expect(s.find('chat-emails-error').exists()).toBe(false);
  });

  it('speaks Spanish', async () => {
    const s = await emails({ emails: false }, 'es');
    expect(s.find('chat-emails').text()).toContain('No recibes correos de esta conversación.');
    expect(s.find('chat-emails-resume').text()).toBe('Volver a recibirlos');
    const on = await emails({ asking: true }, 'es');
    expect(on.find('chat-emails').text()).toBe('Te mandamos cada respuesta a tu correo.');
    expect(on.inDoc('chat-emails-ask')?.getAttribute('aria-label')).toBe('¿Dejar de recibir correos de esta conversación?');
    expect(on.inDoc('chat-emails-ask-submit')?.textContent?.trim()).toBe('Dejar de recibirlos');
    expect(on.inDoc('chat-emails-ask-cancel')?.textContent?.trim()).toBe('Cancelar');
  });
});
