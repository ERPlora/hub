import { toastError } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { RECIPIENT } from '../__tests__/invoice-create';
import { business, errorFrame, flush, mountComposable, OWNER, subId } from '../__tests__/mount-invoice';
import { QUOTE } from '../__tests__/quote';
import type { QuoteOut } from '../../../../frontend/generated/operation-types/invoice';
import { useInvoiceDraft } from './useInvoiceDraft';
import { useQuoteInvoice } from './useQuoteInvoice';

const ACCEPTED: QuoteOut = {
  ...QUOTE,
  status: 'accepted',
  blocks: [{ kind: 'text', title: 'Object', body: 'Kitchen' }, { kind: 'lines', title: '', body: '' }, { kind: 'annex', title: 'Plans', body: 'Floor 1' }],
};
const INVOICED: QuoteOut = {
  ...ACCEPTED,
  status: 'invoiced',
  invoices: [
    { id: 'i8', number: 'FACT-2026-000008', can_open: true },
    { id: 'i9', number: 'FACT-2026-000009', can_open: true },
  ],
};
/** Twenty hours, eight of them invoiced, and a visit invoiced in full. */
const PARTLY: QuoteOut = {
  ...ACCEPTED,
  status: 'partially_invoiced',
  lines: [
    { ...QUOTE.lines[0], invoiced_quantity: '8.000' },
    { ...QUOTE.lines[0], position: 2, description: 'Visit', quantity: '1.000', invoiced_quantity: '1.000' },
  ],
};
const CARD = { id: 'c1', name: 'Luis Lema', company_name: 'Reformas Lema SL', tax_id: 'B76543214', address: 'Calle Mar 2', postal_code: '15001', city: 'A Coruña', country: 'ES' };
const CARD_PATH = '/api/customer/customers/detail';
const CONVERT = '/api/invoice/quotes/convert';
const MAKER = withMenu('invoice', { ...OWNER, permissions: [...OWNER.permissions, 'invoice.view_quote', 'invoice.add_quote'] });
const BLIND = withMenu('invoice', { ...MAKER, permissions: MAKER.permissions.filter((code) => !code.startsWith('customer.')) });

type CardAnswer = [number, unknown] | (() => Promise<Response>);

async function setup(options: { quote?: QuoteOut | null; card?: CardAnswer; session?: typeof MAKER } = {}) {
  let draft!: ReturnType<typeof useInvoiceDraft>;
  let source!: ReturnType<typeof useQuoteInvoice>;
  const m = await mountComposable(
    () => {
      draft = useInvoiceDraft();
      source = useQuoteInvoice('q1', draft);
    },
    { session: options.session ?? MAKER, answers: { [CARD_PATH]: options.card ?? [200, CARD] } },
  );
  const call = await m.live();
  await m.result('base.business.get', business());
  await m.result('invoice.invoice.line_defaults', { tax_rate: '21.00' });
  if (options.quote !== null) await m.result('invoice.quote.get', options.quote ?? ACCEPTED);
  await flush();
  draft.terms.seriesCode.value = 'FACT';
  draft.terms.invoiceType.value = 'F1';
  return { ...m, call, draft, source };
}

describe('useQuoteInvoice', () => {
  it('reads the quote by its id and fills the sheet with it, its customer with the tax details of their card', async () => {
    const s = await setup();
    expect(s.client.stream.subscriptions('invoice.quote.get').map((sub) => sub.params)).toEqual([{ quote_id: 'q1' }]);
    expect(s.source.quote.value?.number).toBe('PRE-2026-000001');
    expect(s.draft.lines.lines.value.map((line) => line.description)).toEqual(['Hours of work']);
    expect(s.draft.notes.value).toBe('Materials not included');
    expect(s.sent().find((sent) => sent.path === CARD_PATH)?.query).toEqual({ id: 'c1' });
    expect(s.draft.terms.recipient.value).toEqual({
      customerId: 'c1',
      name: 'Reformas Lema SL',
      taxId: 'B76543214',
      address: 'Calle Mar 2, 15001 A Coruña, Spain',
      country: 'ES',
      idType: '',
    });
    expect(s.draft.dirty.value).toBe(false);
  });

  it('keeps the customer’s name as the quote says it, taking only the tax ID, the address and the country from the card', async () => {
    const s = await setup({ quote: { ...ACCEPTED, customer_name: 'Reformas Lema Interiorismo' } });
    expect(s.draft.terms.recipient.value).toEqual({
      customerId: 'c1',
      name: 'Reformas Lema Interiorismo',
      taxId: 'B76543214',
      address: 'Calle Mar 2, 15001 A Coruña, Spain',
      country: 'ES',
      idType: '',
    });
    expect(s.draft.dirty.value).toBe(false);
  });

  it('what the server says of the quote later never overwrites the sheet', async () => {
    const s = await setup();
    s.draft.blocks.value = s.draft.blocks.value.filter((block) => block.kind !== 'annex');
    await s.resultOn(s.call, 'invoice.quote.get', { ...ACCEPTED, notes: 'Changed elsewhere' }, 2);
    await flush();
    expect([s.draft.notes.value, s.draft.blocks.value.map((block) => block.kind)]).toEqual(['Materials not included', ['text', 'lines']]);
  });

  it('starts a quote invoiced in part with what is left of it, each item naming the quote’s item it invoices', async () => {
    const s = await setup({ quote: PARTLY });
    expect(s.draft.lines.lines.value).toEqual([{ uid: 1, kind: 'item', description: 'Hours of work', quantity: '12', price: '40.00', taxRate: '21', source: 1 }]);
    expect(s.draft.dirty.value).toBe(false);
  });

  it('converts the quote by its id with the whole sheet as it was written, and says the invoice it made', async () => {
    const s = await setup();
    s.draft.blocks.value = s.draft.blocks.value.filter((block) => block.kind !== 'annex');
    s.draft.lines.lines.value = [{ ...s.draft.lines.lines.value[0], description: 'Hours, first week', quantity: '8' }];
    s.draft.noteShown.value = false;
    s.answerBy({ [CONVERT]: [200, INVOICED] });
    expect(await s.source.convert(s.draft.payload()!)).toEqual({ id: 'i9', number: 'FACT-2026-000009', can_open: true });
    expect(s.sent().find((sent) => sent.path === CONVERT)?.body).toEqual({
      quote_id: 'q1',
      series_code: 'FACT',
      customer_id: 'c1',
      customer_name: 'Reformas Lema SL',
      customer_tax_id: 'B76543214',
      customer_address: 'Calle Mar 2, 15001 A Coruña, Spain',
      customer_country: '',
      customer_id_type: '',
      customer_contact: '',
      notes: '',
      blocks: [{ kind: 'text', title: 'Object', body: 'Kitchen' }, { kind: 'lines' }],
      lines: [{ description: 'Hours, first week', quantity: '8', unit_price: 4000, tax_rate: '21', quote_position: 1 }],
    });
  });

  it('converts each item with the product or the service of the quote’s item and its tax category', async () => {
    const s = await setup({ quote: { ...ACCEPTED, lines: [{ ...QUOTE.lines[0], service_id: 's1', tax_category_key: 'service.generic' }] } });
    s.answerBy({ [CONVERT]: [200, INVOICED] });
    await s.source.convert(s.draft.payload()!);
    expect((s.sent().find((sent) => sent.path === CONVERT)?.body as { lines: unknown[] }).lines).toEqual([
      { description: 'Hours of work', quantity: '20', unit_price: 4000, tax_rate: '21', tax_category_key: 'service.generic', service_id: 's1', quote_position: 1 },
    ]);
  });

  it('starts an item whose tax category takes another rate today with that rate, sends it so and says it changed', async () => {
    const today = { ...QUOTE.lines[0], tax_category_key: 'product.generic', product_id: 'p1', invoice_tax_rate: '22.00' };
    const s = await setup({ quote: { ...ACCEPTED, lines: [today] } });
    expect([s.draft.lines.lines.value[0].taxRate, s.source.taxChanged.value, s.draft.dirty.value]).toEqual(['22', true, false]);
    s.answerBy({ [CONVERT]: [200, INVOICED] });
    await s.source.convert(s.draft.payload()!);
    expect((s.sent().find((sent) => sent.path === CONVERT)?.body as { lines: unknown[] }).lines).toEqual([
      { description: 'Hours of work', quantity: '20', unit_price: 4000, tax_rate: '22', tax_category_key: 'product.generic', product_id: 'p1', quote_position: 1 },
    ]);
  });

  it('says nothing changed while every item takes the quote’s rate', async () => {
    const s = await setup();
    expect(s.source.taxChanged.value).toBe(false);
  });

  it('without its card, the invoice goes to the customer written and to no card', async () => {
    const s = await setup();
    s.draft.terms.recipient.value = { ...RECIPIENT, customerId: null };
    s.answerBy({ [CONVERT]: [200, INVOICED] });
    await s.source.convert(s.draft.payload()!);
    expect(s.sent().find((sent) => sent.path === CONVERT)?.body).toMatchObject({ customer_id: '', customer_name: 'Talleres Pérez SL' });
  });

  it('a quote without a card starts with its customer by name and reads no card', async () => {
    const s = await setup({ quote: { ...ACCEPTED, customer_id: null } });
    expect(s.sent().some((sent) => sent.path === CARD_PATH)).toBe(false);
    expect(s.draft.terms.recipient.value).toMatchObject({ customerId: null, name: 'Reformas Lema SL', taxId: '' });
  });

  it('whoever does not read the cards starts with the quote’s customer by name', async () => {
    const s = await setup({ session: BLIND });
    expect(s.sent().some((sent) => sent.path === CARD_PATH)).toBe(false);
    expect(s.draft.terms.recipient.value).toMatchObject({ customerId: 'c1', name: 'Reformas Lema SL', taxId: '' });
  });

  it('a card that cannot be read is said, and its details are typed', async () => {
    const s = await setup({ card: [500, { error: { code: 'internal_error', message: 'boom' } }] });
    expect(toastError).toHaveBeenCalledWith('The customer’s card could not be read: type their details.');
    expect(s.draft.terms.recipient.value).toMatchObject({ customerId: 'c1', name: 'Reformas Lema SL', taxId: '' });
  });

  it('a card that answers once the customer was changed leaves what was written', async () => {
    let answer: (response: Response) => void = () => {};
    const s = await setup({ card: () => new Promise<Response>((resolve) => (answer = resolve)) });
    s.draft.terms.recipient.value = RECIPIENT;
    answer(Response.json(CARD));
    await flush();
    expect(s.draft.terms.recipient.value).toEqual(RECIPIENT);
  });

  it('says a quote that is not there, or that could not be read', async () => {
    for (const [code, said] of [
      ['invoice.quote_not_found', 'Quote not found'],
      ['internal_error', 'The quote could not be loaded'],
    ]) {
      const s = await setup({ quote: null });
      expect(s.source.loadError.value).toBeNull();
      s.call.push(errorFrame(subId(s.client, 'invoice.quote.get'), code));
      await flush();
      expect(s.source.loadError.value).toBe(said);
      expect(s.source.quote.value).toBeNull();
    }
  });
});
