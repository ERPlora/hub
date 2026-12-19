// The window that emails a sale's receipt (SALE-F45): the address of the sale's customer proposed (none to whoever may
// not see the customers' contact details), editable; «Send», and then it follows that email: on its way, sent, or not
// sent and why, sent again as a new email. A refusal of the server (the hourly limit used up, a demo) is said on top.
import { describe, expect, it } from 'vitest';

import { errorFrame } from '../../../../../packages/ui/src/sdk/__tests__/live-harness';
import { expectUnsavedFormAsksBeforeClosing, expectUntouchedWindowClosesAtOnce } from '../../../../../base/frontend/__tests__/unsaved-form';
import { click, flush, ionValue, mountSale } from '../../__tests__/mount-sale';
import type { ReceiptEmailListOut, ReceiptEmailOut } from '../../operations/sales';
import ReceiptEmailDialog from './ReceiptEmailDialog.vue';

const LIST = 'sale.email.list';
const QUEUED: ReceiptEmailOut = { id: 'e1', to: 'ana@example.com', status: 'queued', requested_at: '2026-12-18T11:00:00Z', sent_at: null, reason: '' };
const SENT: ReceiptEmailOut = { ...QUEUED, status: 'sent', sent_at: '2026-12-18T11:00:03Z' };
const REFUSED = 'That address does not accept the email. Check it and send it again.';
const FAILED: ReceiptEmailOut = { ...QUEUED, status: 'failed', reason: REFUSED };
const TOO_MANY = 'This business has sent all the receipts it can send by email in an hour. Try again later.';

type Field = HTMLElement & { value?: string; label?: string; helperText?: string; readonly?: boolean };

async function setup(options: { locale?: 'en' | 'es'; duplicate?: boolean } = {}) {
  const m = await mountSale(ReceiptEmailDialog, {
    props: { open: true, saleId: 's1', duplicate: options.duplicate ?? true },
    locale: options.locale ?? 'en',
  });
  let answered = 0;
  const list = async (body: ReceiptEmailListOut) => m.result(LIST, body, { sale_id: 's1' }, ++answered);
  const address = () => m.inDoc('sale-receipt-email-to') as Field;
  const submit = () => m.inDoc('sale-receipt-email-submit') as (HTMLElement & { disabled?: boolean }) | null;
  const state = () => m.inDoc('sale-receipt-email-state');
  const hint = () => m.inDoc('sale-receipt-email-hint');
  const type = async (value: string) => {
    address().dispatchEvent(new Event('input', { bubbles: true }));
    await ionValue(address(), value, 'ionInput');
  };
  const sends = () => m.sent().filter((request) => request.path === '/api/sale/sales/email');
  await m.live();
  return { ...m, list, address, submit, state, hint, type, sends };
}

/** Ana's address proposed and «Send» pressed: her email is asked for and on its way. */
async function asked(options: Parameters<typeof setup>[0] = {}) {
  const s = await setup(options);
  await s.list({ customer_email: 'ana@example.com', emails: [] });
  s.answer(200, QUEUED);
  await click(s.submit());
  return s;
}

describe('ReceiptEmailDialog', () => {
  it('proposes the email of the sale’s customer', async () => {
    const s = await setup();
    expect(s.params(LIST)).toEqual([{ sale_id: 's1' }]);
    await s.list({ customer_email: 'ana@example.com', emails: [] });
    expect(s.inDoc('sale-receipt-email')?.getAttribute('aria-label')).toBe('Send the receipt by email');
    expect(s.address().value).toBe('ana@example.com');
    expect(s.address().label).toBe('Customer’s email');
    expect(s.address().helperText).toBe('The receipt goes attached as a PDF. Replies reach the business owner’s email.');
    expect(s.submit()?.textContent?.trim()).toBe('Send');
    expect(s.submit()?.disabled).toBe(false);
    expect(s.state()).toBeNull();
  });

  it('while it looks for the customer’s email it says so, and what is written meanwhile stays', async () => {
    const s = await setup();
    expect(s.address().helperText).toBe('Looking for the customer’s email…');
    await s.type('luis@example.com');
    await s.list({ customer_email: 'ana@example.com', emails: [] });
    expect(s.address().value).toBe('luis@example.com');
  });

  it('without an address to propose, or for whoever may not see it, it waits for one', async () => {
    const s = await setup();
    await s.list({ customer_email: null, emails: [] });
    expect(s.address().value).toBe('');
    expect(s.submit()?.disabled).toBe(true);
    expect(s.hint()?.textContent?.trim()).toBe('Write the email to send it to.');
    await s.type('   ');
    expect(s.submit()?.disabled).toBe(true);
    expect(s.hint()?.textContent?.trim()).toBe('Write the email to send it to.');
    await s.type('luis@example.com');
    expect(s.submit()?.disabled).toBe(false);
    expect(s.hint()).toBeNull();
  });

  it('while it sends, «Send» waits without asking for an email already written', async () => {
    const s = await asked();
    expect(s.submit()?.disabled).toBe(true);
    expect(s.hint()).toBeNull();
    await s.list({ customer_email: 'ana@example.com', emails: [{ ...QUEUED, status: 'sending' }] });
    expect(s.submit()?.disabled).toBe(true);
    expect(s.hint()).toBeNull();
    await s.type('');
    expect(s.submit()?.disabled).toBe(true);
    expect(s.hint()).toBeNull();
  });

  it('sent again after a failure, it does not ask for the email either; with the field emptied it does', async () => {
    const s = await asked();
    await s.list({ customer_email: 'ana@example.com', emails: [FAILED] });
    expect(s.hint()).toBeNull();
    await s.type('');
    expect(s.hint()?.textContent?.trim()).toBe('Write the email to send it to.');
    await s.type('ana@example.com');
    s.answer(200, { ...QUEUED, id: 'e2' });
    await click(s.submit());
    expect(s.state()?.textContent?.trim()).toBe('Sending the receipt to ana@example.com…');
    expect(s.submit()?.disabled).toBe(true);
    expect(s.hint()).toBeNull();
  });

  it('if the customer’s email cannot be read, it can still be written', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(LIST), 'unavailable'));
    await flush();
    expect(s.address().helperText).toBe('The customer’s email could not be read: write it.');
    await s.type('luis@example.com');
    expect(s.submit()?.disabled).toBe(false);
  });

  it('sends the receipt as the window’s paper is, and follows it until it is sent', async () => {
    const s = await asked({ duplicate: false });
    const [request] = s.sends();
    expect(request).toMatchObject({ method: 'POST', path: '/api/sale/sales/email' });
    expect(request.body).toEqual({
      sale_id: 's1',
      to: 'ana@example.com',
      duplicate: false,
      attempt_key: expect.stringMatching(/^receipt-email-[\w-]{36}$/),
    });
    expect(s.state()?.textContent?.trim()).toBe('Sending the receipt to ana@example.com…');
    expect(s.submit()?.disabled).toBe(true);
    await s.list({ customer_email: 'ana@example.com', emails: [{ ...QUEUED, status: 'sending' }] });
    expect(s.state()?.textContent?.trim()).toBe('Sending the receipt to ana@example.com…');
    await s.list({ customer_email: 'ana@example.com', emails: [SENT] });
    expect(s.state()?.textContent?.trim()).toBe('Receipt sent to ana@example.com.');
    expect(s.state()?.querySelector('[role]')?.getAttribute('role')).toBe('status');
    expect(s.submit()).toBeNull();
    expect(s.inDoc('sale-receipt-email-done')?.textContent?.trim()).toBe('Close');
    expect(s.address().readonly).toBe(true);
  });

  it('says why it was not sent, and sending again is another email', async () => {
    const s = await asked();
    await s.list({ customer_email: 'ana@example.com', emails: [FAILED] });
    expect(s.state()?.textContent?.trim()).toBe(`The receipt was not sent: ${REFUSED}`);
    expect(s.state()?.querySelector('[role]')?.getAttribute('role')).toBe('alert');
    expect(s.submit()?.disabled).toBe(false);
    s.answer(200, { ...QUEUED, id: 'e2' });
    await click(s.submit());
    const [first, again] = s.sends().map((request) => (request.body as { attempt_key: string }).attempt_key);
    expect(again).not.toBe(first);
    expect(s.state()?.textContent?.trim()).toBe('Sending the receipt to ana@example.com…');
  });

  it('a retry after the network failed goes with the same key, so it is never sent twice', async () => {
    const s = await setup();
    await s.list({ customer_email: 'ana@example.com', emails: [] });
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
    await s.list({ customer_email: 'ana@example.com', emails: [] });
    s.answer(429, { error: { code: 'base.rate_limited', message: TOO_MANY } });
    await click(s.submit());
    expect(s.inDoc('sale-receipt-email-error')?.textContent).toContain(TOO_MANY);
    expect(s.state()).toBeNull();
  });

  it('opened again, it starts over with a new key', async () => {
    const s = await asked();
    await s.list({ customer_email: 'ana@example.com', emails: [SENT] });
    await s.wrapper.setProps({ open: false });
    await s.wrapper.setProps({ open: true });
    await flush();
    expect(s.state()).toBeNull();
    expect(s.submit()?.disabled).toBe(false);
    s.answer(200, { ...QUEUED, id: 'e2' });
    await click(s.submit());
    const [first, another] = s.sends().map((request) => (request.body as { attempt_key: string }).attempt_key);
    expect(another).not.toBe(first);
  });

  it('closing it with another address written and not sent asks «Discard changes?»; as opened it closes at once', async () => {
    const s = await setup();
    await s.list({ customer_email: 'ana@example.com', emails: [] });
    await expectUntouchedWindowClosesAtOnce(s, 'sale-receipt-email');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('sale-receipt-email'),
      change: () => s.type('luis@example.com'),
      restore: () => s.type('ana@example.com'),
    });
  });

  it('once sent to the address written, it closes without asking', async () => {
    const s = await setup();
    await s.list({ customer_email: null, emails: [] });
    await s.type('luis@example.com');
    s.answer(200, { ...QUEUED, to: 'luis@example.com' });
    await click(s.submit());
    await s.list({ customer_email: null, emails: [{ ...SENT, to: 'luis@example.com' }] });
    await click(s.inDoc('sale-receipt-email-done'));
    await flush();
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('speaks the reader’s language', async () => {
    const s = await setup({ locale: 'es' });
    await s.list({ customer_email: 'ana@example.com', emails: [] });
    expect(s.inDoc('sale-receipt-email')?.getAttribute('aria-label')).toBe('Enviar el tique por correo');
    expect(s.address().label).toBe('Correo del cliente');
    expect(s.address().helperText).toBe('El tique va adjunto en PDF. Las respuestas llegan al correo del propietario del negocio.');
    expect(s.submit()?.textContent?.trim()).toBe('Enviar');
    s.answer(200, QUEUED);
    await click(s.submit());
    expect(s.state()?.textContent?.trim()).toBe('Enviando el tique a ana@example.com…');
    await s.list({ customer_email: 'ana@example.com', emails: [SENT] });
    expect(s.state()?.textContent?.trim()).toBe('Tique enviado a ana@example.com.');
  });
});
