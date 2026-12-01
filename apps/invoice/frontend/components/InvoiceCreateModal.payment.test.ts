// The «Payment method» and the «IBAN» of «New manual invoice» (INVOICE-F03, INVOICE-F27): the business's payment
// details to begin with, followed live while untouched and left to the server; what the person types or empties is sent.
import { describe, expect, it } from 'vitest';

import { CREATED, setup } from '../__tests__/invoice-create';
import { click, flush, ionValue } from '../__tests__/mount-invoice';

const ISSUER = 'invoice.issuer.get';
const IBAN = 'ES91 2100 0418 4502 0005 1332';
const details = (payment_method: string, payment_iban: string) => ({ configured: true, payment_method, payment_iban });

describe('InvoiceCreateModal: the payment details', () => {
  type Input = HTMLElement & { value: unknown; errorText?: string };
  async function invoiceReady() {
    const s = await setup();
    await s.choose('FACT', 'F1');
    await s.recipient();
    await s.line('Course', '100');
    await s.result(ISSUER, details('Bank transfer', IBAN));
    const input = (key: 'method' | 'iban') => s.inDoc(`invoice-create-payment-${key}`) as Input;
    /** What the window sends. */
    async function sent() {
      s.answer(201, CREATED);
      await click(s.submit());
      return s.sent().at(-1)?.body as { payment_method?: string; payment_iban?: string };
    }
    return { ...s, input, sent };
  }

  it('come with the business’s, and the server puts them itself', async () => {
    const s = await invoiceReady();
    expect([s.input('method').value, s.input('iban').value]).toEqual(['Bank transfer', IBAN]);
    const body = await s.sent();
    expect(body).not.toHaveProperty('payment_method');
    expect(body).not.toHaveProperty('payment_iban');
  });

  it('follow the business’s while untouched', async () => {
    const s = await invoiceReady();
    await s.result(ISSUER, details('Bizum', ''));
    expect([s.input('method').value, s.input('iban').value]).toEqual(['Bizum', '']);
  });

  it('send what the person changed or emptied', async () => {
    const s = await invoiceReady();
    await ionValue(s.input('method'), ' Cash ', 'ionInput');
    await ionValue(s.input('iban'), '', 'ionInput');
    await s.result(ISSUER, details('Bizum', IBAN));
    expect([s.input('method').value, s.input('iban').value]).toEqual([' Cash ', '']);
    expect(await s.sent()).toMatchObject({ payment_method: 'Cash', payment_iban: '' });
  });

  it('a refused IBAN is said under it', async () => {
    const s = await invoiceReady();
    await ionValue(s.input('iban'), 'ES91 2100 0418 4502 0005 1333', 'ionInput');
    s.answer(422, { error: { code: 'invalid_payload', message: 'Check the highlighted details.', fields: { payment_iban: 'That IBAN is not valid.' } } });
    await click(s.submit());
    await flush();
    expect(s.input('iban').errorText).toBe('That IBAN is not valid.');
  });

  it('opened again, start with the business’s', async () => {
    const s = await invoiceReady();
    await ionValue(s.input('method'), 'Cash', 'ionInput');
    await s.wrapper.setProps({ open: false });
    await s.wrapper.setProps({ open: true });
    expect(s.input('method').value).toBe('Bank transfer');
  });

  it('Android Back asks once one is changed, and no more once it is put back', async () => {
    const s = await setup();
    await s.territory('vat', '21.00');
    await s.result(ISSUER, details('Bank transfer', IBAN));
    const method = (value: string) => ionValue(s.inDoc('invoice-create-payment-method'), value, 'ionInput');
    await s.asksBeforeClosing(() => method('Cash'), () => method('Bank transfer'));
  });
});
