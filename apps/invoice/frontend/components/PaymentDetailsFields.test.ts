// The «Payment method» and the «IBAN» (INVOICE-F27, INVOICE-F03): the same two fields in the Issuer's «Payment details»
// and in «New manual invoice».
import { describe, expect, it } from 'vitest';

import { ionValue, mountInvoice } from '../__tests__/mount-invoice';
import PaymentDetailsFields from './PaymentDetailsFields.vue';

type Input = HTMLElement & { value: unknown; label: string; maxlength: number; readonly: boolean; errorText?: string; fill?: string };

async function setup(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  const m = await mountInvoice(PaymentDetailsFields, {
    props: { method: 'Bank transfer', iban: 'ES91 2100 0418 4502 0005 1332', fieldErrors: {}, testid: 'invoice-create', ...props },
    locale,
  });
  const input = (key: 'method' | 'iban') => m.find(`invoice-create-payment-${key}`).element as Input;
  return { ...m, input };
}

describe('PaymentDetailsFields', () => {
  it('shows what it is given, under its labels', async () => {
    const s = await setup();
    expect([s.input('method').label, s.input('method').value]).toEqual(['Payment method', 'Bank transfer']);
    expect([s.input('iban').label, s.input('iban').value]).toEqual(['IBAN', 'ES91 2100 0418 4502 0005 1332']);
    // A short text, and the longest IBAN in groups of four.
    expect([s.input('method').maxlength, s.input('iban').maxlength]).toEqual([100, 42]);
    expect([s.input('iban').getAttribute('mode'), s.input('iban').fill]).toEqual(['md', 'outline']);
  });

  it('gives each change as it is typed', async () => {
    const s = await setup();
    await ionValue(s.input('method'), 'Bizum', 'ionInput');
    await ionValue(s.input('iban'), '', 'ionInput');
    expect(s.wrapper.emitted('update:method')).toEqual([['Bizum']]);
    expect(s.wrapper.emitted('update:iban')).toEqual([['']]);
  });

  it('says a refusal under its field', async () => {
    const s = await setup({ fieldErrors: { payment_iban: 'That IBAN is not valid.' } });
    expect(s.input('iban').errorText).toBe('That IBAN is not valid.');
    expect(s.input('iban').classList.contains('ion-invalid')).toBe(true);
    expect(s.input('method').classList.contains('ion-invalid')).toBe(false);
  });

  it('only shows them to whoever may not change them', async () => {
    const s = await setup({ readonly: true });
    expect([s.input('method').readonly, s.input('iban').readonly]).toEqual([true, true]);
  });

  it('speaks Spanish', async () => {
    const s = await setup({}, 'es');
    expect([s.input('method').label, s.input('iban').label]).toEqual(['Forma de pago', 'IBAN']);
  });
});
