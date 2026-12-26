// What a manual invoice says besides its lines and notes, the same in «New manual invoice» (INVOICE-F03) and in «Convert
// into invoice» (INVOICE-F35): the series, the two dates, the payment details, the recipient and the withholding, and what
// of them goes to the server.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RECIPIENT } from '../__tests__/invoice-create';
import { business, flush, mountComposable } from '../__tests__/mount-invoice';
import { recipientFrom } from '../lib/recipient';
import { type InvoiceTerms, useInvoiceTerms } from './useInvoiceTerms';

const ISSUER = 'invoice.issuer.get';
const IBAN = 'ES91 2100 0418 4502 0005 1332';
const BLANK = { customer_name: '', customer_tax_id: '', customer_address: '', customer_country: '', customer_id_type: '' };

beforeEach(() => vi.useFakeTimers({ now: new Date('2026-11-24T23:30:00Z'), toFake: ['Date', 'setInterval', 'clearInterval'] }));
afterEach(() => vi.useRealTimers());

async function setup() {
  let terms!: InvoiceTerms;
  const m = await mountComposable(() => {
    terms = useInvoiceTerms();
  });
  await m.live();
  await m.result('base.business.get', business({ timezone: 'Europe/Madrid' }));
  await m.result(ISSUER, { configured: true, payment_method: 'Bank transfer', payment_iban: IBAN });
  return { ...m, terms, flush };
}

describe('useInvoiceTerms', () => {
  it('opens on today on the business’s clock with its payment details, and leaves to the server what nobody changed', async () => {
    const { terms } = await setup();
    terms.reset();
    expect(terms.today.value).toBe('2026-11-25');
    expect([terms.paymentMethod.value, terms.paymentIban.value]).toEqual(['Bank transfer', IBAN]);
    expect(terms.payload()).toEqual(BLANK);
  });

  it('left open past midnight, moves on to the new day, which is the one the server dates it with', async () => {
    const { terms } = await setup();
    terms.reset();
    vi.setSystemTime(new Date('2026-12-31T22:59:30Z'));
    vi.advanceTimersByTime(60_000);
    expect(terms.today.value).toBe('2027-01-01');
    expect(terms.payload()).toEqual(BLANK);
  });

  it('left open past midnight, keeps the day the person chose', async () => {
    const { terms } = await setup();
    terms.reset();
    terms.issueDate.value = '2026-11-20';
    vi.setSystemTime(new Date('2026-12-31T22:59:30Z'));
    vi.advanceTimersByTime(60_000);
    expect(terms.issueDate.value).toBe('2026-11-20');
    expect(terms.payload()).toMatchObject({ issue_date: '2026-11-20' });
  });

  it('sends what the person chose', async () => {
    const { terms } = await setup();
    terms.reset();
    terms.seriesCode.value = 'FACT';
    terms.invoiceType.value = 'F1';
    terms.issueDate.value = '2026-11-20';
    terms.dueDate.value = '2026-12-20';
    terms.paymentMethod.value = ' Cash ';
    terms.paymentIban.value = '';
    terms.withholding.value = 15;
    terms.recipient.value = RECIPIENT;
    expect(terms.payload()).toEqual({
      series_code: 'FACT',
      issue_date: '2026-11-20',
      due_date: '2026-12-20',
      customer_name: 'Talleres Pérez SL',
      customer_tax_id: 'B12345674',
      customer_address: 'Calle Luna 3',
      customer_country: '',
      customer_id_type: '',
      withholding_rate: 15,
      payment_method: 'Cash',
      payment_iban: '',
    });
  });

  it('a full invoice is ready with its whole recipient and may be withheld; a ticket needs nobody and never is', async () => {
    const { terms } = await setup();
    terms.reset();
    terms.invoiceType.value = 'F1';
    expect(terms.ready.value).toBe(false);
    terms.recipient.value = RECIPIENT;
    expect(terms.ready.value).toBe(true);
    terms.invoiceType.value = 'F2';
    terms.recipient.value = recipientFrom(null);
    terms.withholding.value = 15;
    expect(terms.ready.value).toBe(true);
    expect(terms.payload()).not.toHaveProperty('withholding_rate');
  });

  it('reset starts again on the recipient given, and says nothing changed until something does', async () => {
    const { terms } = await setup();
    terms.seriesCode.value = 'FACT';
    terms.dueDate.value = '2026-12-20';
    terms.withholding.value = 7;
    terms.reset({ ...RECIPIENT, customerId: 'c1' });
    expect([terms.dueDate.value, terms.withholding.value, terms.recipient.value.customerId]).toEqual(['', null, 'c1']);
    expect(terms.written()).toEqual(terms.opened());
    terms.issueDate.value = '2026-11-20';
    expect(terms.written()).not.toEqual(terms.opened());
  });

  it('the series the select picks on opening is no change; another one chosen after it is', async () => {
    const { terms, flush } = await setup();
    terms.reset();
    terms.seriesCode.value = 'FACT';
    await flush();
    expect(terms.written()).toEqual(terms.opened());
    terms.seriesCode.value = 'TICKET';
    await flush();
    expect(terms.written()).not.toEqual(terms.opened());
  });

  it('a recipient known after opening is taken while nobody wrote over the one it opened with', async () => {
    const { terms } = await setup();
    terms.reset();
    terms.startWith({ ...RECIPIENT, customerId: 'c1' });
    expect(terms.recipient.value.customerId).toBe('c1');
    expect(terms.written()).toEqual(terms.opened());
    terms.recipient.value = { ...terms.recipient.value, name: 'Other SL' };
    terms.startWith(recipientFrom(null));
    expect(terms.recipient.value.name).toBe('Other SL');
  });

  it('starts again with the series it opened with, not with the one chosen since', async () => {
    const { terms } = await setup();
    terms.seriesCode.value = 'FACT';
    await flush();
    terms.seriesCode.value = 'TICKET';
    terms.reset();
    expect([terms.seriesCode.value, terms.opened().series]).toEqual(['FACT', 'FACT']);
  });
});
