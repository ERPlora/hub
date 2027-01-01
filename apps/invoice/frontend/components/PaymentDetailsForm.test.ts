// The «Payment details» of Invoicing → Issuer (INVOICE-F27): how a customer pays an invoice made by hand, saved with
// its own «Save» and only in what changed (`invoice.payment_details.update`); a refusal goes under its field.
import { describe, expect, it } from 'vitest';

import { click, flush, ionValue, mountInvoice } from '../__tests__/mount-invoice';
import type { IssuerOut } from '../../../../frontend/generated/operation-types/invoice';
import PaymentDetailsForm from './PaymentDetailsForm.vue';

const IBAN = 'ES91 2100 0418 4502 0005 1332';
const ISSUER: IssuerOut = {
  configured: true,
  legal_name: 'Peluquería Ana SL',
  tax_id: 'B12345674',
  address: 'Calle Mayor 1',
  postal_code: '',
  city: 'Madrid',
  province: '',
  country: 'ES',
  address_line: 'Calle Mayor 1, Madrid',
  source: 'manual',
  synced_version: null,
  synced_at: null,
  updated_at: null,
  intra_eu_operator: false,
  vat_number: 'B12345674',
  payment_method: 'Bank transfer',
  payment_iban: IBAN,
};

type Input = HTMLElement & { value: unknown; errorText?: string };

async function setup(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  const m = await mountInvoice(PaymentDetailsForm, { props: { issuer: ISSUER, readonly: false, ...props }, locale });
  const input = (key: 'method' | 'iban') => m.find(`invoice-payment-payment-${key}`).element as Input;
  const save = () => m.find('invoice-payment-save');
  return { ...m, input, save };
}

describe('PaymentDetailsForm', () => {
  it('shows the business’s, and «Save» waits for a change', async () => {
    const s = await setup();
    expect([s.input('method').value, s.input('iban').value]).toEqual(['Bank transfer', IBAN]);
    expect((s.save().element as HTMLButtonElement).disabled).toBe(true);
  });

  it('saves only what changed, and says so', async () => {
    const s = await setup();
    await ionValue(s.input('iban'), 'DE89 3704 0044 0532 0130 00', 'ionInput');
    s.answer(200, { ...ISSUER, payment_iban: 'DE89 3704 0044 0532 0130 00' });
    await click(s.save().element);
    expect(s.sent()).toEqual([
      { method: 'POST', path: '/api/invoice/payment_details', query: {}, body: { payment_iban: 'DE89 3704 0044 0532 0130 00' } },
    ]);
    expect(s.find('invoice-payment-saved').text()).toBe('Payment details saved.');
  });

  it('an emptied one is sent empty, to remove it', async () => {
    const s = await setup();
    await ionValue(s.input('method'), '', 'ionInput');
    s.answer(200, { ...ISSUER, payment_method: '' });
    await click(s.save().element);
    expect(s.sent()[0]?.body).toEqual({ payment_method: '' });
  });

  it('a refused IBAN is said under it', async () => {
    const s = await setup();
    await ionValue(s.input('iban'), 'ES91 2100 0418 4502 0005 1333', 'ionInput');
    s.answer(422, { error: { code: 'invalid_payload', message: 'Check the highlighted details.', fields: { payment_iban: 'That IBAN is not valid.' } } });
    await click(s.save().element);
    await flush();
    expect(s.input('iban').errorText).toBe('That IBAN is not valid.');
  });

  it('whoever may not change them only looks', async () => {
    const s = await setup({ readonly: true });
    expect(s.save().exists()).toBe(false);
  });

  it('speaks Spanish', async () => {
    const s = await setup({}, 'es');
    await ionValue(s.input('method'), 'Bizum', 'ionInput');
    s.answer(200, { ...ISSUER, payment_method: 'Bizum' });
    await click(s.save().element);
    expect(s.find('invoice-payment-saved').text()).toBe('Datos de cobro guardados.');
  });
});
