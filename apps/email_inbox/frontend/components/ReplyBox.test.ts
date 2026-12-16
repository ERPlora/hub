// «Reply» in a conversation (EMAIL_INBOX-F12): from the account with the person's name, «To» already given, «Cc» if
// wanted, the text, «Attach» and «Send» (or Ctrl+Enter); the email is saved with a key of its own and leaves after it;
// a refusal keeps what was written with its reason, and sending again goes with the same key, never twice.
import { configureAssistant } from '@erplora/ui/components';
import { afterEach, describe, expect, it } from 'vitest';

import { click, conversation, flush, ionValue, mountInbox, words } from '../__tests__/mount-inbox';
import ReplyBox from './ReplyBox.vue';

const SENT = { id: 'm9', conversation_id: 'c1', account_id: 'a1', status: 'queued', error_code: '', error_message: '' };

async function mountBox(answer: [number, unknown] = [201, SENT], over: Parameters<typeof conversation>[0] = {}) {
  const m = await mountInbox(ReplyBox, {
    props: { conversation: conversation(over) },
    api: () => Response.json(answer[1], { status: answer[0] }),
  });
  const text = () => m.find('email-inbox-reply-text');
  const type = async (value: string) => ionValue(text().element, value, 'ionInput');
  const sendCalls = () => m.sent().filter((call) => call.path === '/api/email_inbox/messages/send');
  return { ...m, text, type, sendCalls };
}

afterEach(() => configureAssistant(undefined));

describe('ReplyBox', () => {
  it('offers to draft the reply with the assistant where the assistant may be used', async () => {
    configureAssistant({ canUse: () => true } as unknown as Parameters<typeof configureAssistant>[0]);
    const m = await mountBox();
    const assist = m.find('email-inbox-reply-assist');
    expect([assist.attributes('aria-label'), assist.attributes('title'), assist.text()]).toEqual(['Draft with the assistant', 'Draft with the assistant', '']);
    await click(assist.element);
    expect(m.wrapper.emitted('assist')).toHaveLength(1);
    configureAssistant(undefined);
    const none = await mountBox();
    expect(none.find('email-inbox-reply-assist').exists()).toBe(false);
  });

  it('tells the conversation while its email is on its way, and when it is refused', async () => {
    const m = await mountBox([409, { error: { code: 'email_inbox.account_rejected', message: 'The account asks to check its password.' } }]);
    await m.type('Hola');
    await click(m.find('email-inbox-reply-send').element);
    await flush();
    expect(m.wrapper.emitted('sending')).toEqual([[true], [false]]);
    expect(m.find('email-inbox-reply-error').text()).toContain('The account asks to check its password.');
  });

  it('says it goes from the account with the person’s name, to the address the email asks for', async () => {
    const { find } = await mountBox();
    expect(words(find('email-inbox-reply-from').element)).toBe('From: Lucía · citas@salon.example');
    expect(words(find('email-inbox-reply-to').element)).toBe('To: carmen@correo.example');
  });

  it('names the other side by name to whoever does not see the addresses', async () => {
    const { find } = await mountBox([201, SENT], { contact_address: null, display_name: 'c•••@correo.example' });
    expect(words(find('email-inbox-reply-to').element)).toBe('To: c•••@correo.example');
  });

  it('sends nothing while nothing is written', async () => {
    const { find } = await mountBox();
    expect((find('email-inbox-reply-send').element as HTMLElement & { disabled?: boolean }).disabled).toBe(true);
  });

  it('sends the reply with its copy and a key of its own, then starts a new one', async () => {
    const m = await mountBox();
    await click(m.find('email-inbox-reply-cc-toggle').element);
    await ionValue(m.find('email-inbox-reply-cc').element, 'marta@salon.example, ana@x.example', 'ionInput');
    await m.type('El sábado a las 10 te va bien');
    const send = m.find('email-inbox-reply-send');
    expect(send.attributes('aria-label')).toBe('Send');
    expect(send.attributes('title')).toBe('Send');
    await click(send.element);
    await flush();
    const [call] = m.sendCalls();
    expect(call.body).toMatchObject({
      conversation_id: 'c1',
      text: 'El sábado a las 10 te va bien',
      cc: ['marta@salon.example', 'ana@x.example'],
      attachments: [],
    });
    expect((call.body as { send_key: string }).send_key).toMatch(/^[0-9a-f-]{36}$/);
    expect((m.text().element as HTMLElement & { value?: string }).value).toBe('');
    expect(m.wrapper.emitted('dirty')?.at(-1)).toEqual([false]);
  });

  it('sends with Ctrl+Enter', async () => {
    const m = await mountBox();
    await m.type('Hola');
    m.text().element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }));
    await flush();
    expect(m.sendCalls()).toHaveLength(1);
  });

  it('keeps the text with the reason of a refusal, and sends it again with the same key', async () => {
    const m = await mountBox([409, { error: { code: 'email_inbox.password_rejected', message: 'The account citas@salon.example no longer takes its password.' } }]);
    await m.type('Hola');
    await click(m.find('email-inbox-reply-send').element);
    await flush();
    expect(m.find('email-inbox-reply-error').text()).toContain('The account citas@salon.example no longer takes its password.');
    expect((m.text().element as HTMLElement & { value?: string }).value).toBe('Hola');
    await click(m.find('email-inbox-reply-send').element);
    await flush();
    const [first, second] = m.sendCalls();
    expect((second.body as { send_key: string }).send_key).toBe((first.body as { send_key: string }).send_key);
  });

  it('says it holds something unsent as soon as something is written', async () => {
    const m = await mountBox();
    await m.type('H');
    expect(m.wrapper.emitted('dirty')?.at(-1)).toEqual([true]);
  });
});
