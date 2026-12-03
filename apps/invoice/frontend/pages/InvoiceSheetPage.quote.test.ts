// The sheet of the invoice of an accepted quote (INVOICE-F35): the manual invoice's sheet, opened from the quote with its
// customer, «Attention of», rows, blocks and footnote. The rows, the footnote and «Attention of» are the quote's and are
// only read; the terms, the customer and the blocks are written. «Issue invoice» converts the quote, says so and opens
// the invoice; a refusal stays on the sheet; Back returns to the quote, asking first once something changed.
import { toastSuccess } from '@erplora/ui/shell';
import { AppPage } from '@erplora/ui/shell';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { CustomerSearchStub, DEFAULTS, SeriesSelectStub, seriesPicker } from '../__tests__/invoice-create';
import { business, click, errorFrame, flush, mountInvoice, OWNER, subId } from '../__tests__/mount-invoice';
import { QUOTE } from '../__tests__/quote';
import InvoiceDateFields from '../components/InvoiceDateFields.vue';
import RecipientFields from '../components/RecipientFields.vue';
import SheetLinesEditor from '../components/SheetLinesEditor.vue';
import { plain } from '../lib/format';
import type { QuoteOut } from '../operations/quotes';
import InvoiceSheetPage from './InvoiceSheetPage.vue';

const asked = vi.hoisted(() => vi.fn());
vi.mock('@erplora/ui/components', async (importOriginal) =>
  (await import('../../../../base/frontend/__tests__/confirm')).componentsConfirmingWith(importOriginal, asked),
);
beforeEach(() => asked.mockReset());

const ACCEPTED: QuoteOut = {
  ...QUOTE,
  status: 'accepted',
  customer_contact: 'Luis Lema',
  blocks: [{ kind: 'lines' }, { kind: 'text', title: 'Scope', body: 'Two days' }],
};
const INVOICED: QuoteOut = { ...ACCEPTED, status: 'invoiced', invoice: { id: 'i9', number: 'FACT-2026-000009' } };
const CARD = { id: 'c1', name: 'Luis Lema', company_name: 'Reformas Lema SL', tax_id: 'B76543214', address: 'Calle Mar 2', postal_code: '15001', city: 'A Coruña', country: 'ES' };
const CONVERT = '/api/invoice/quotes/convert';
const MAKER = withMenu('invoice', { ...OWNER, permissions: [...OWNER.permissions, 'invoice.view_quote', 'invoice.add_quote'] });

async function setup(options: { locale?: 'en' | 'es'; quote?: boolean } = {}) {
  const m = await mountInvoice(InvoiceSheetPage, {
    path: '/invoice/quotes/q1/invoice',
    props: { quoteId: 'q1' },
    session: MAKER,
    locale: options.locale,
    stubs: { SeriesSelect: SeriesSelectStub, CustomerSearch: CustomerSearchStub },
    answers: { '/api/customer/customers/detail': [200, CARD] },
  });
  const call = await m.live();
  await m.result('base.business.get', business());
  await m.result(DEFAULTS, { tax_rate: '21.00' });
  if (options.quote !== false) {
    await m.result('invoice.quote.get', ACCEPTED);
    await flush();
    await seriesPicker(m)('FACT', 'F1');
  }
  const text = (testid: string) => plain(m.find(testid).text());
  const page = () => m.wrapper.findComponent(AppPage);
  async function issue(answer: [number, unknown]): Promise<unknown> {
    m.answerBy({ [CONVERT]: answer });
    await click(m.find('invoice-sheet-issue').element);
    await flush();
    return m.sent().find((sent) => sent.path === CONVERT)?.body;
  }
  return { ...m, call, text, page, issue };
}

describe('InvoiceSheetPage: the invoice of an accepted quote', () => {
  it('loads with the shape of the sheet, and «Issue invoice» waits', async () => {
    const s = await setup({ quote: false });
    expect(s.find('invoice-sheet-loading').exists()).toBe(true);
    expect(s.find('invoice-sheet-paper').exists()).toBe(false);
    expect((s.find('invoice-sheet-issue').element as HTMLButtonElement & { disabled: boolean }).disabled).toBe(true);
  });

  it('is titled by the quote, goes back to it and opens with what it says, its customer with their card’s tax details', async () => {
    const s = await setup();
    expect(s.find('invoice-sheet-loading').exists()).toBe(false);
    expect(s.page().props()).toMatchObject({ title: 'Convert PRE-2026-000001 into an invoice', backHref: '/invoice/quotes/q1' });
    expect(s.text('sheet-heading')).toBe('Invoice');
    expect(s.wrapper.findComponent(RecipientFields).props('modelValue')).toMatchObject({ customerId: 'c1', name: 'Reformas Lema SL', taxId: 'B76543214' });
    expect(s.text('invoice-sheet-issue')).toBe('Issue invoice');
  });

  it('its rows, its footnote and «Attention of» are the quote’s and only read; its blocks are written', async () => {
    const s = await setup();
    const rows = s.wrapper.findComponent(SheetLinesEditor);
    expect([rows.props('readonly'), rows.props('lines').map((line: { description: string }) => line.description)]).toEqual([true, ['Hours of work']]);
    expect(s.text('sheet-footnote-text')).toBe('Materials not included');
    expect(s.find('sheet-contact').exists()).toBe(false);
    expect(s.text('sheet-customer')).toContain('Attention of: Luis Lema');
    expect(s.find('sheet-block-2-title').exists()).toBe(true);
  });

  it('issues it by converting the quote with what the sheet says, says so and opens the invoice', async () => {
    const s = await setup();
    expect(await s.issue([200, INVOICED])).toEqual({
      quote_id: 'q1',
      series_code: 'FACT',
      customer_id: 'c1',
      customer_name: 'Reformas Lema SL',
      customer_tax_id: 'B76543214',
      customer_address: 'Calle Mar 2, 15001 A Coruña, Spain',
      customer_country: '',
      customer_id_type: '',
      blocks: [{ kind: 'lines' }, { kind: 'text', title: 'Scope', body: 'Two days' }],
    });
    expect(s.sent().some((sent) => sent.path === '/api/invoice/invoices')).toBe(false);
    expect(toastSuccess).toHaveBeenCalledWith('Invoice FACT-2026-000009 issued');
    expect(s.router.currentRoute.value.fullPath).toBe('/invoice/invoices/i9');
  });

  it('a refusal stays on the sheet with what was written', async () => {
    const s = await setup();
    const refusal = 'Only an accepted quote is turned into an invoice. Nothing was issued.';
    await s.issue([409, { error: { code: 'invoice.quote_not_accepted', message: refusal } }]);
    expect(s.text('invoice-sheet-failure')).toContain(refusal);
    expect(s.router.currentRoute.value.fullPath).toBe('/invoice/quotes/q1/invoice');
    expect(s.wrapper.findComponent(RecipientFields).props('modelValue')).toMatchObject({ taxId: 'B76543214' });
  });

  it('says so when the quote is not there, without a sheet', async () => {
    const s = await setup({ quote: false });
    s.call.push(errorFrame(subId(s.client, 'invoice.quote.get'), 'invoice.quote_not_found'));
    await flush();
    expect(s.text('invoice-sheet-load-error')).toBe('Quote not found');
    expect([s.find('invoice-sheet-loading').exists(), s.find('invoice-sheet-paper').exists()]).toEqual([false, false]);
  });

  it('Back leaves at once as it opened, and asks once something changed', async () => {
    const s = await setup();
    const beforeBack = s.page().props('beforeBack') as () => Promise<boolean>;
    expect(await beforeBack()).toBe(true);
    expect(asked).not.toHaveBeenCalled();
    s.wrapper.findComponent(InvoiceDateFields).vm.$emit('update:dueDate', '2026-12-24');
    await flush();
    asked.mockResolvedValue(false);
    expect(await beforeBack()).toBe(false);
    expect(asked).toHaveBeenCalledWith(expect.objectContaining({ title: 'Discard the changes?' }));
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    expect(s.page().props('title')).toBe('Convertir PRE-2026-000001 en factura');
    expect(s.text('invoice-sheet-issue')).toBe('Emitir factura');
  });
});
