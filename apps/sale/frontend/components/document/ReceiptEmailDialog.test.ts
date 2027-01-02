// The window that emails a sale's receipt (SALE-F45): from ERPlora's address it goes to one of the business's people,
// who forwards it (whoever sends it, by default), never to an address typed freely; «Send», and then it follows that
// email: on its way, sent, or not sent and why, sent again as a new email. A refusal of the server (the hourly limit used
// up, a demo) is said on top.
import { describe, expect, it } from 'vitest';

import { errorFrame } from '../../../../../packages/ui/src/sdk/__tests__/live-harness';
import { expectUnsavedFormAsksBeforeClosing, expectUntouchedWindowClosesAtOnce } from '../../../../../base/frontend/__tests__/unsaved-form';
import { click, flush, ionValue, mountSale } from '../../__tests__/mount-sale';
import type { ReceiptEmailListOut, ReceiptEmailOut } from '../../../../../frontend/generated/operation-types/sale';
import ReceiptEmailDialog from './ReceiptEmailDialog.vue';

const LIST = 'sale.email.list';
const PABLO = 'pablo@bar.example';
const OLGA = 'olga@bar.example';
/** Whom the reader may send it to: themselves first. */
const PEOPLE = [
  { name: 'Pablo', email: PABLO },
  { name: 'Olga', email: OLGA },
];
const QUEUED: ReceiptEmailOut = { id: 'e1', to: PABLO, status: 'queued', requested_at: '2026-12-18T11:00:00Z', sent_at: null, reason: '' };
const SENT: ReceiptEmailOut = { ...QUEUED, status: 'sent', sent_at: '2026-12-18T11:00:03Z' };
const REFUSED = 'That address does not accept the email. Check it and send it again.';
const FAILED: ReceiptEmailOut = { ...QUEUED, status: 'failed', reason: REFUSED };
const TOO_MANY = 'This business has sent all the receipts it can send by email in an hour. Try again later.';

type Field = HTMLElement & { value?: string; label?: string; helperText?: string; disabled?: boolean; errorText?: string };

async function setup(options: { locale?: 'en' | 'es'; duplicate?: boolean } = {}) {
  const m = await mountSale(ReceiptEmailDialog, {
    props: { open: true, saleId: 's1', duplicate: options.duplicate ?? true },
    locale: options.locale ?? 'en',
  });
  let answered = 0;
  const list = async (body: Partial<ReceiptEmailListOut>) =>
    m.result(LIST, { customer_email: 'ana@example.com', emails: [], senders: [], recipients: PEOPLE, ...body }, { sale_id: 's1' }, ++answered);
  const address = () => m.inDoc('sale-receipt-email-to') as Field;
  const submit = () => m.inDoc('sale-receipt-email-submit') as (HTMLElement & { disabled?: boolean }) | null;
  const state = () => m.inDoc('sale-receipt-email-state');
  const hint = () => m.inDoc('sale-receipt-email-hint');
  const choose = (email: string) => ionValue(address(), email);
  const from = () => m.inDoc('sale-receipt-email-from') as Field | null;
  const sends = () => m.sent().filter((request) => request.path === '/api/sale/sales/email');
  await m.live();
  return { ...m, list, address, submit, state, hint, choose, from, sends };
}

/** The people offered and «Send» pressed: the email to whoever sends it is asked for and on its way. */
async function asked(options: Parameters<typeof setup>[0] = {}) {
  const s = await setup(options);
  await s.list({});
  s.answer(200, QUEUED);
  await click(s.submit());
  return s;
}

describe('ReceiptEmailDialog', () => {
  it('offers the people of the business, whoever sends it first, and nothing is typed', async () => {
    const s = await setup();
    expect(s.params(LIST)).toEqual([{ sale_id: 's1' }]);
    await s.list({});
    expect(s.inDoc('sale-receipt-email')?.getAttribute('aria-label')).toBe('Send the receipt by email');
    expect([s.address().tagName, s.address().value, s.address().label]).toEqual(['ION-SELECT', PABLO, 'Send to']);
    expect(s.address().helperText).toBe(
      'The receipt goes attached as a PDF to the person of the business you choose, who forwards it to the customer.',
    );
    expect(s.submit()?.textContent?.trim()).toBe('Send');
    expect(s.submit()?.disabled).toBe(false);
    expect(s.state()).toBeNull();
  });

  it('while it looks for the people of the business it says so, and the one chosen meanwhile stays', async () => {
    const s = await setup();
    expect(s.address().helperText).toBe('Looking for the people of the business…');
    expect(s.submit()?.disabled).toBe(true);
    await s.list({});
    await s.choose(OLGA);
    await s.list({ recipients: [...PEOPLE] });
    expect(s.address().value).toBe(OLGA);
  });

  it('with nobody of the business to send it to, it cannot be sent and says whom to choose', async () => {
    const s = await setup();
    await s.list({ recipients: [] });
    expect(s.submit()?.disabled).toBe(true);
    expect(s.hint()?.textContent?.trim()).toBe('Choose whom to send it to.');
  });

  it('while it sends, «Send» waits without asking whom to send it to', async () => {
    const s = await asked();
    expect(s.submit()?.disabled).toBe(true);
    expect(s.hint()).toBeNull();
    await s.list({ emails: [{ ...QUEUED, status: 'sending' }] });
    expect(s.submit()?.disabled).toBe(true);
    expect(s.hint()).toBeNull();
  });

  it('sent again after a failure, it goes to the one chosen then', async () => {
    const s = await asked();
    await s.list({ emails: [FAILED] });
    expect(s.hint()).toBeNull();
    await s.choose(OLGA);
    s.answer(200, { ...QUEUED, id: 'e2', to: OLGA });
    await click(s.submit());
    expect(s.state()?.textContent?.trim()).toBe(`Sending the receipt to ${OLGA}…`);
    expect(s.submit()?.disabled).toBe(true);
    expect(s.hint()).toBeNull();
  });

  it('if the people of the business cannot be read, it says so and nothing can be sent', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(LIST), 'unavailable'));
    await flush();
    expect(s.address().helperText).toBe('The people of the business could not be read. Try again in a moment.');
    expect(s.submit()?.disabled).toBe(true);
  });

  it('sends the receipt as the window’s paper is, and follows it until it is sent', async () => {
    const s = await asked({ duplicate: false });
    const [request] = s.sends();
    expect(request).toMatchObject({ method: 'POST', path: '/api/sale/sales/email' });
    expect(request.body).toEqual({
      sale_id: 's1',
      to: PABLO,
      duplicate: false,
      attempt_key: expect.stringMatching(/^receipt-email-[\w-]{36}$/),
    });
    expect(s.state()?.textContent?.trim()).toBe(`Sending the receipt to ${PABLO}…`);
    expect(s.submit()?.disabled).toBe(true);
    await s.list({ emails: [{ ...QUEUED, status: 'sending' }] });
    expect(s.state()?.textContent?.trim()).toBe(`Sending the receipt to ${PABLO}…`);
    await s.list({ emails: [SENT] });
    expect(s.state()?.textContent?.trim()).toBe(`Receipt sent to ${PABLO}.`);
    expect(s.state()?.querySelector('[role]')?.getAttribute('role')).toBe('status');
    expect(s.submit()).toBeNull();
    expect(s.inDoc('sale-receipt-email-done')?.textContent?.trim()).toBe('Close');
    expect(s.address().disabled).toBe(true);
  });

  it('says why it was not sent, and sending again is another email', async () => {
    const s = await asked();
    await s.list({ emails: [FAILED] });
    expect(s.state()?.textContent?.trim()).toBe(`The receipt was not sent: ${REFUSED}`);
    expect(s.state()?.querySelector('[role]')?.getAttribute('role')).toBe('alert');
    expect(s.submit()?.disabled).toBe(false);
    s.answer(200, { ...QUEUED, id: 'e2' });
    await click(s.submit());
    const [first, again] = s.sends().map((request) => (request.body as { attempt_key: string }).attempt_key);
    expect(again).not.toBe(first);
    expect(s.state()?.textContent?.trim()).toBe(`Sending the receipt to ${PABLO}…`);
  });

  it('a retry after the network failed goes with the same key, so it is never sent twice', async () => {
    const s = await setup();
    await s.list({});
    s.answer(503, { error: { code: 'database_unavailable', message: 'Try again' } });
    await click(s.submit());
    expect(s.inDoc('sale-receipt-email-error')?.textContent).toContain('The receipt could not be sent. Try again.');
    s.answer(200, QUEUED);
    await click(s.submit());
    const [first, retry] = s.sends().map((request) => (request.body as { attempt_key: string }).attempt_key);
    expect(retry).toBe(first);
  });

  it('with the emails of the hour used up it says so, and nothing is followed', async () => {
    const s = await setup();
    await s.list({});
    s.answer(429, { error: { code: 'base.rate_limited', message: TOO_MANY } });
    await click(s.submit());
    expect(s.inDoc('sale-receipt-email-error')?.textContent).toContain(TOO_MANY);
    expect(s.state()).toBeNull();
  });

  it('opened again, it starts over with a new key', async () => {
    const s = await asked();
    await s.list({ emails: [SENT] });
    // Closed as a person closes it once sent: «Close».
    await s.wrapper.setProps({ 'onUpdate:open': (open: boolean) => s.wrapper.setProps({ open }) });
    await click(s.inDoc('sale-receipt-email-done'));
    expect(s.wrapper.props('open')).toBe(false);
    await s.wrapper.setProps({ open: true });
    await flush();
    expect(s.state()).toBeNull();
    expect(s.submit()?.disabled).toBe(false);
    s.answer(200, { ...QUEUED, id: 'e2' });
    await click(s.submit());
    const [first, another] = s.sends().map((request) => (request.body as { attempt_key: string }).attempt_key);
    expect(another).not.toBe(first);
  });

  it('closing it with another person chosen and not sent asks «Discard changes?»; as opened it closes at once', async () => {
    const s = await setup();
    await s.list({});
    await expectUntouchedWindowClosesAtOnce(s, 'sale-receipt-email');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('sale-receipt-email'),
      change: () => s.choose(OLGA),
      restore: () => s.choose(PABLO),
    });
  });

  it('once sent to the person chosen, it closes without asking', async () => {
    const s = await setup();
    await s.list({});
    await s.choose(OLGA);
    s.answer(200, { ...QUEUED, to: OLGA });
    await click(s.submit());
    await s.list({ emails: [{ ...SENT, to: OLGA }] });
    await click(s.inDoc('sale-receipt-email-done'));
    await flush();
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('speaks the reader’s language', async () => {
    const s = await setup({ locale: 'es' });
    expect(s.address().helperText).toBe('Buscando a la gente del negocio…');
    await s.list({});
    expect(s.inDoc('sale-receipt-email')?.getAttribute('aria-label')).toBe('Enviar el tique por correo');
    expect(s.address().label).toBe('Enviar a');
    expect(s.address().helperText).toBe('El tique va adjunto en PDF a la persona del negocio que elijas, que se lo reenvía al cliente.');
    expect(s.submit()?.textContent?.trim()).toBe('Enviar');
    s.answer(200, QUEUED);
    await click(s.submit());
    expect(s.state()?.textContent?.trim()).toBe(`Enviando el tique a ${PABLO}…`);
    await s.list({ emails: [SENT] });
    expect(s.state()?.textContent?.trim()).toBe(`Tique enviado a ${PABLO}.`);
  });
});

describe('ReceiptEmailDialog from an address of the business’s own', () => {
  const CITAS = 'citas@bar.example';
  /** The people offered with an address of the business's own, and that address chosen. */
  async function fromCitas(options: Parameters<typeof setup>[0] & { customer?: string } = {}) {
    const s = await setup(options);
    await s.list({ senders: [CITAS], customer_email: options.customer ?? 'ana@example.com' });
    await ionValue(s.from(), CITAS);
    return s;
  }

  it('without any to offer, it sends as ERPlora and asks nothing about where from', async () => {
    const s = await setup();
    await s.list({});
    expect(s.from()).toBeNull();
  });

  it('from the address chosen it goes to the customer’s email, editable, and says where the replies arrive', async () => {
    const s = await fromCitas();
    expect([s.address().tagName, s.address().value, s.address().label]).toEqual(['ION-INPUT', 'ana@example.com', 'Customer’s email']);
    expect(s.address().helperText).toBe(`The receipt goes attached as a PDF. Replies reach ${CITAS}.`);
    s.answer(200, { ...QUEUED, to: 'ana@example.com' });
    await click(s.submit());
    expect(s.sends()[0].body).toEqual({
      sale_id: 's1',
      to: 'ana@example.com',
      send_from: CITAS,
      duplicate: true,
      attempt_key: expect.stringMatching(/^receipt-email-[\w-]{36}$/),
    });
    expect(s.state()?.textContent?.trim()).toBe('Sending the receipt to ana@example.com…');
  });

  it('without the customer’s email it waits for the address written', async () => {
    const s = await fromCitas({ customer: '' });
    expect(s.submit()?.disabled).toBe(true);
    expect(s.hint()?.textContent?.trim()).toBe('Write the email to send it to.');
    await ionValue(s.address(), '   ', 'ionInput');
    expect(s.submit()?.disabled).toBe(true);
    await ionValue(s.address(), ' compras@cliente.example ', 'ionInput');
    s.answer(200, QUEUED);
    await click(s.submit());
    expect(s.sends()[0].body).toMatchObject({ to: 'compras@cliente.example', send_from: CITAS });
  });

  it('an address it may no longer leave from is said under its field', async () => {
    const s = await fromCitas();
    s.answer(422, { error: { code: 'invalid_payload', message: 'Check the highlighted details.', fields: { send_from: 'You cannot send from that address.' } } });
    await click(s.submit());
    expect(s.from()?.errorText).toBe('You cannot send from that address.');
  });

  it('once sent, neither where from nor where to changes', async () => {
    const s = await fromCitas();
    s.answer(200, QUEUED);
    await click(s.submit());
    await s.list({ senders: [CITAS], emails: [SENT] });
    expect([s.from()?.disabled, s.address().disabled]).toEqual([true, true]);
  });

  it('another address chosen alone asks «Discard changes?» before closing', async () => {
    const s = await setup();
    await s.list({ senders: [CITAS] });
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('sale-receipt-email'),
      change: () => ionValue(s.from(), CITAS),
      restore: () => ionValue(s.from(), ''),
    });
  });

  it('opened again it leaves as ERPlora again, to a person of the business', async () => {
    const s = await fromCitas();
    await s.wrapper.setProps({ open: false });
    await s.wrapper.setProps({ open: true });
    await flush();
    expect([s.from()?.value, s.address().tagName]).toEqual(['', 'ION-SELECT']);
  });

  it('speaks the reader’s language', async () => {
    const s = await fromCitas({ locale: 'es', customer: '' });
    expect(s.from()?.label).toBe('Enviar desde');
    expect(s.address().label).toBe('Correo del cliente');
    expect(s.address().helperText).toBe(`El tique va adjunto en PDF. Las respuestas llegan a ${CITAS}.`);
    expect(s.hint()?.textContent?.trim()).toBe('Escribe el correo al que enviarlo.');
  });
});
