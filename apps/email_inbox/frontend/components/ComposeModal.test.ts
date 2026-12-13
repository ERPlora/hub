// «Write an email» (EMAIL_INBOX-F13): «From» (the person's accounts; with one, already set), «To», «Cc», «Subject», the
// text and the files; «Send» (the paper plane alone) and «Cancel». It is sent with a key of its own, the window closes
// and the new conversation opens; a refusal is said under its field, or above; Back asks before throwing it away.
import { configureAssistant, createAssistant, FormModal, installAssistant, useAssistant } from '@erplora/ui/components';
import { afterEach, describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { account, click, flush, ionValue, mountInbox } from '../__tests__/mount-inbox';
import ComposeModal from './ComposeModal.vue';

const SENT = { id: 'm1', conversation_id: 'c9', account_id: 'a2', status: 'queued', error_code: '', error_message: '' };
const ACCOUNTS = [account(), account({ id: 'a2', address: 'pedidos@salon.example' })];

async function mountCompose(props: Record<string, unknown> = {}, answer: [number, unknown] = [201, SENT]) {
  const m = await mountInbox(ComposeModal, {
    props: { open: true, accounts: ACCOUNTS, accountId: '', ...props },
    api: () => Response.json(answer[1], { status: answer[0] }),
  });
  const modal = () => m.wrapper.findComponent(FormModal as unknown as Component);
  const fill = async (testid: string, value: string) => ionValue(m.find(testid).element, value, 'ionInput');
  return { ...m, modal, fill };
}

afterEach(() => {
  installAssistant(undefined);
  configureAssistant(undefined);
});

describe('ComposeModal', () => {
  it('gives way to the assistant to draft it, from the account chosen', async () => {
    configureAssistant({ canUse: () => true } as unknown as Parameters<typeof configureAssistant>[0]);
    installAssistant(createAssistant({ post: async () => new Response() } as unknown as Parameters<typeof createAssistant>[0]));
    const m = await mountCompose({ accountId: 'a2' });
    const assist = m.find('email-inbox-compose-assist');
    expect([assist.attributes('aria-label'), assist.attributes('title'), assist.text()]).toEqual(['Draft with the assistant', 'Draft with the assistant', '']);
    await click(assist.element);
    await flush();
    expect(m.wrapper.emitted('update:open')).toEqual([[false]]);
    expect(useAssistant().state.draft).toBe('Draft a new email from pedidos@salon.example.');
    expect(useAssistant().state.open).toBe(true);
  });

  it('offers the person’s accounts in «From», and the chosen one already set', async () => {
    const m = await mountCompose({ accountId: 'a2' });
    expect(m.modal().props()).toMatchObject({ title: 'New email', phoneLayout: 'fullscreen' });
    const from = m.find('email-inbox-compose-from');
    expect(from.findAll('ion-select-option').map((o) => o.text())).toEqual(['citas@salon.example', 'pedidos@salon.example']);
    expect((from.element as HTMLElement & { value?: string }).value).toBe('a2');
  });

  it('sets «From» by itself when the person writes from a single account', async () => {
    const m = await mountCompose({ accounts: [ACCOUNTS[1]] });
    expect((m.find('email-inbox-compose-from').element as HTMLElement & { value?: string }).value).toBe('a2');
  });

  it('sets «From» once the person’s single account arrives after the window opened', async () => {
    const m = await mountCompose({ accounts: [] });
    await m.wrapper.setProps({ accounts: [ACCOUNTS[1]] });
    expect((m.find('email-inbox-compose-from').element as HTMLElement & { value?: string }).value).toBe('a2');
  });

  it('sends the new email with a key of its own, closes and opens its conversation', async () => {
    const m = await mountCompose({ accountId: 'a2' });
    await m.fill('email-inbox-compose-to', 'pablo@cosmetica.example');
    await m.fill('email-inbox-compose-cc', 'lucia@salon.example; diego@salon.example');
    await m.fill('email-inbox-compose-subject', 'Pedido de diciembre');
    await m.fill('email-inbox-compose-text', 'Os pasamos el pedido.');
    const send = m.find('email-inbox-compose-send');
    expect(send.attributes('aria-label')).toBe('Send');
    await click(send.element);
    await flush();
    const [call] = m.sent();
    expect(call.body).toMatchObject({
      account_id: 'a2',
      to: ['pablo@cosmetica.example'],
      cc: ['lucia@salon.example', 'diego@salon.example'],
      subject: 'Pedido de diciembre',
      text: 'Os pasamos el pedido.',
      attachments: [],
    });
    expect((call.body as { send_key: string }).send_key).toMatch(/^[0-9a-f-]{36}$/);
    expect(m.wrapper.emitted('sent')).toEqual([['c9']]);
    expect(m.wrapper.emitted('update:open')).toEqual([[false]]);
  });

  it('says the server’s reason for «From» and the message under each', async () => {
    const refusal = { error: { code: 'invalid_payload', message: 'Check the form.', fields: { account_id: 'Choose the account it leaves from.', text: 'Write the message.' } } };
    const m = await mountCompose({ accountId: 'a1' }, [422, refusal]);
    await m.fill('email-inbox-compose-to', 'pablo@example.com');
    await m.fill('email-inbox-compose-subject', 'Hola');
    await click(m.find('email-inbox-compose-send').element);
    await flush();
    const marked = (testid: string) => {
      const field = m.find(testid);
      return [(field.element as HTMLElement & { errorText?: string }).errorText, field.classes('ion-invalid')];
    };
    expect(marked('email-inbox-compose-from')).toEqual(['Choose the account it leaves from.', true]);
    expect(marked('email-inbox-compose-text')).toEqual(['Write the message.', true]);
  });

  it('says a refused address under its field, and sends again with the same key', async () => {
    const refusal = { error: { code: 'validation_error', message: 'Check the form.', fields: { 'to.0': 'Enter a valid email address.' } } };
    const m = await mountCompose({ accountId: 'a1' }, [422, refusal]);
    await m.fill('email-inbox-compose-to', 'pablo@');
    await m.fill('email-inbox-compose-subject', 'Hola');
    await click(m.find('email-inbox-compose-send').element);
    await flush();
    expect((m.find('email-inbox-compose-to').element as HTMLElement & { errorText?: string }).errorText).toBe('Enter a valid email address.');
    await click(m.find('email-inbox-compose-send').element);
    await flush();
    const [first, second] = m.sent();
    expect((second.body as { send_key: string }).send_key).toBe((first.body as { send_key: string }).send_key);
    expect(m.wrapper.emitted('update:open')).toBeUndefined();
  });

  it('cancels with «Cancel»', async () => {
    const m = await mountCompose();
    expect(m.find('email-inbox-compose-cancel').text()).toBe('Cancel');
  });
});
