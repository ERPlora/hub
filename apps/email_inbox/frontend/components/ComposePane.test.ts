// «Write an email» in the inbox's page (EMAIL_INBOX-F13): beside the list on a wide page or the whole page otherwise,
// titled «New email» with its own way out; «From» (the person's accounts; with one, already set), «To», «Cc»,
// «Subject», the text and the files; «Send» (the paper plane alone) and «Cancel». It is sent with a key of its own and
// the new conversation opens; a refused field says why under it, and a refusal of no field says «Could not send. What
// you wrote is still here.» with «Retry»; what is typed is told to the page, which asks before throwing it away; the
// assistant opens beside it and closes nothing.
import { configureAssistant, createAssistant, installAssistant, useAssistant } from '@erplora/ui/components';
import { afterEach, describe, expect, it } from 'vitest';

import { account, click, flush, ionValue, marked, mountInbox } from '../__tests__/mount-inbox';
import ComposePane from './ComposePane.vue';
import PaneTop from './PaneTop.vue';

const SENT = { id: 'm1', conversation_id: 'c9', account_id: 'a2', status: 'queued', error_code: '', error_message: '' };
const ACCOUNTS = [account(), account({ id: 'a2', address: 'pedidos@salon.example' })];

async function mountCompose(props: Record<string, unknown> = {}, answer: [number, unknown] = [201, SENT]) {
  const m = await mountInbox(ComposePane, {
    props: { accounts: ACCOUNTS, accountId: '', wide: true, ...props },
    api: () => Response.json(answer[1], { status: answer[0] }),
  });
  const fill = async (testid: string, value: string) => ionValue(m.find(testid).element, value, 'ionInput');
  const value = (testid: string) => (m.find(testid).element as HTMLElement & { value?: string }).value;
  return { ...m, fill, value };
}

afterEach(() => {
  installAssistant(undefined);
  configureAssistant(undefined);
});

describe('ComposePane', () => {
  it('is a part of the page titled «New email», with its own way out and «Cancel»', async () => {
    const m = await mountCompose({ wide: false });
    expect(m.find('email-inbox-compose').element.tagName).toBe('SECTION');
    expect(m.wrapper.findComponent(PaneTop).props()).toMatchObject({ title: 'New email', wide: false, testid: 'email-inbox-compose' });
    m.wrapper.findComponent(PaneTop).vm.$emit('close');
    const cancel = m.find('email-inbox-compose-cancel');
    expect(cancel.text()).toBe('Cancel');
    await click(cancel.element);
    expect(m.wrapper.emitted('close')).toHaveLength(2);
  });

  it('hands it to the assistant from the account chosen, and stays open with what was written', async () => {
    configureAssistant({ canUse: () => true } as unknown as Parameters<typeof configureAssistant>[0]);
    installAssistant(createAssistant({ post: async () => new Response() } as unknown as Parameters<typeof createAssistant>[0]));
    const m = await mountCompose({ accountId: 'a2' });
    await m.fill('email-inbox-compose-subject', 'Pedido de diciembre');
    const assist = m.find('email-inbox-compose-assist');
    expect([assist.attributes('aria-label'), assist.attributes('title'), assist.text()]).toEqual(['Draft with the assistant', 'Draft with the assistant', '']);
    await click(assist.element);
    await flush();
    expect(m.wrapper.emitted('close')).toBeUndefined();
    expect(document.body.textContent).not.toContain('Discard changes?');
    expect(useAssistant().state.draft).toBe('Draft a new email from pedidos@salon.example.');
    expect(useAssistant().state.open).toBe(true);
    expect(m.value('email-inbox-compose-subject')).toBe('Pedido de diciembre');
  });

  it('offers the person’s accounts in «From», and the chosen one already set', async () => {
    const m = await mountCompose({ accountId: 'a2' });
    const from = m.find('email-inbox-compose-from');
    expect(from.findAll('ion-select-option').map((o) => o.text())).toEqual(['citas@salon.example', 'pedidos@salon.example']);
    expect(m.value('email-inbox-compose-from')).toBe('a2');
  });

  it('sets «From» by itself when the person writes from a single account', async () => {
    const m = await mountCompose({ accounts: [ACCOUNTS[1]] });
    expect(m.value('email-inbox-compose-from')).toBe('a2');
  });

  it('sets «From» once the person’s single account arrives after it opened', async () => {
    const m = await mountCompose({ accounts: [] });
    await m.wrapper.setProps({ accounts: [ACCOUNTS[1]] });
    expect(m.value('email-inbox-compose-from')).toBe('a2');
  });

  it('tells the page while something is written, but not for the account it leaves from', async () => {
    const m = await mountCompose({ accountId: 'a1' });
    m.find('email-inbox-compose-from').element.dispatchEvent(new CustomEvent('ionChange', { detail: { value: 'a2' } }));
    await flush();
    expect(m.wrapper.emitted('dirty')).toBeUndefined();
    await m.fill('email-inbox-compose-to', 'pablo@cosmetica.example');
    await flush();
    await m.fill('email-inbox-compose-to', '');
    await flush();
    expect(m.wrapper.emitted('dirty')).toEqual([[true], [false]]);
  });

  it('sends the new email with a key of its own and opens its conversation', async () => {
    const m = await mountCompose({ accountId: 'a2' });
    await m.fill('email-inbox-compose-to', 'pablo@cosmetica.example');
    await m.fill('email-inbox-compose-cc', 'lucia@salon.example; diego@salon.example');
    await m.fill('email-inbox-compose-subject', 'Pedido de diciembre');
    await m.fill('email-inbox-compose-text', 'Os pasamos el pedido.');
    const send = m.find('email-inbox-compose-send');
    expect([send.attributes('aria-label'), send.attributes('title'), send.text()]).toEqual(['Send', 'Send', '']);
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
  });

  it('holds its ways out while the email is on its way, and gives them back with the reason when it is refused', async () => {
    let answer!: (response: Response) => void;
    const m = await mountInbox(ComposePane, {
      props: { accounts: ACCOUNTS, accountId: 'a1', wide: false },
      api: () => new Promise<Response>((resolve) => (answer = resolve)),
    });
    await ionValue(m.find('email-inbox-compose-to').element, 'pablo@cosmetica.example', 'ionInput');
    await ionValue(m.find('email-inbox-compose-text').element, 'Os pasamos el pedido.', 'ionInput');
    await click(m.find('email-inbox-compose-send').element);
    await flush();
    expect(m.wrapper.emitted('sending')).toEqual([[true]]);
    expect(m.wrapper.findComponent(PaneTop).props('held')).toBe(true);
    await click(m.find('email-inbox-compose-cancel').element);
    expect(m.wrapper.emitted('close')).toBeUndefined();
    answer(Response.json({ error: { code: 'email_inbox.account_rejected', message: 'The account asks to check its password.' } }, { status: 409 }));
    await flush();
    expect(m.wrapper.emitted('sending')).toEqual([[true], [false]]);
    expect(m.wrapper.findComponent(PaneTop).props('held')).toBe(false);
    expect(m.find('email-inbox-compose-error').text()).toContain('The account asks to check its password.');
    await click(m.find('email-inbox-compose-cancel').element);
    expect(m.wrapper.emitted('close')).toHaveLength(1);
  });

  it('says the server’s reason for «From» and the message under each', async () => {
    const refusal = { error: { code: 'invalid_payload', message: 'Check the form.', fields: { account_id: 'Choose the account it leaves from.', text: 'Write the message.' } } };
    const m = await mountCompose({ accountId: 'a1' }, [422, refusal]);
    await m.fill('email-inbox-compose-to', 'pablo@example.com');
    await m.fill('email-inbox-compose-subject', 'Hola');
    await click(m.find('email-inbox-compose-send').element);
    await flush();
    expect(marked(m.find('email-inbox-compose-from'))).toEqual(['Choose the account it leaves from.', true]);
    expect(marked(m.find('email-inbox-compose-text'))).toEqual(['Write the message.', true]);
    expect(m.find('email-inbox-compose-error').exists()).toBe(false);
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
    expect(m.wrapper.emitted('sent')).toBeUndefined();
  });

  it('says a refusal of no field, keeps what was written and sends it again with «Retry», with the same key', async () => {
    const refusal = { error: { code: 'email_inbox.account_unreachable', message: 'The server of citas@salon.example does not answer.' } };
    const m = await mountCompose({ accountId: 'a1' }, [409, refusal]);
    await m.fill('email-inbox-compose-to', 'pablo@cosmetica.example');
    await m.fill('email-inbox-compose-text', 'Os pasamos el pedido.');
    await click(m.find('email-inbox-compose-send').element);
    await flush();
    const error = m.find('email-inbox-compose-error');
    expect(error.text()).toContain('Could not send. What you wrote is still here.');
    expect(error.text()).toContain('The server of citas@salon.example does not answer.');
    expect(m.value('email-inbox-compose-text')).toBe('Os pasamos el pedido.');
    await click(m.find('email-inbox-compose-retry').element);
    await flush();
    const [first, second] = m.sent();
    expect((second.body as { send_key: string }).send_key).toBe((first.body as { send_key: string }).send_key);
  });
});
