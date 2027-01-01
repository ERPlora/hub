// The quote's sheet once Taxes changed the rule of an item of the catalog (INVOICE-F29): while it can be written it shows
// the total it will be saved with, on the day it is dated; one answered or invoiced shows what it kept and saves nothing.
import { IonButton } from '@ionic/vue';
import { describe, expect, it } from 'vitest';
import { nextTick } from 'vue';

import { browserDownloads, outOfTheAppAfterEach } from '../../../../base/frontend/__tests__/app-download';
import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { GENERIC, genericAt } from '../__tests__/category-rates';
import { business, click, flush, mountInvoice, OWNER } from '../__tests__/mount-invoice';
import { QUOTE } from '../__tests__/quote';
import QuoteHeadDates from '../components/QuoteHeadDates.vue';
import SendEmailModal from '../components/SendEmailModal.vue';
import { plain } from '../lib/format';
import type { QuoteOut } from '../../../../frontend/generated/operation-types/invoice';
import QuoteSheetPage from './QuoteSheetPage.vue';

const RATES = 'invoice.quote.category_rates';
const UPDATE = '/api/invoice/quotes/update';
const MAKER = withMenu('invoice', { ...OWNER, permissions: [...OWNER.permissions, 'invoice.view_quote', 'invoice.add_quote'] });
const LOOKER = withMenu('invoice', { ...OWNER, permissions: ['invoice.view_quote'] });
const CATALOG: QuoteOut = { ...QUOTE, customer_id: null, lines: [{ ...QUOTE.lines[0], tax_category_key: GENERIC, product_id: 'p1' }] };

outOfTheAppAfterEach();

async function setup(quote: QuoteOut, session = MAKER) {
  const m = await mountInvoice(QuoteSheetPage, { path: '/invoice/quotes/q1', props: { id: 'q1' }, session });
  await m.live();
  await m.result('base.business.get', business());
  await m.result('invoice.quote.line_defaults', { tax_rate: '21.00' });
  await m.result('invoice.quote.get', quote);
  await m.reopen();
  const text = (testid: string) => plain(m.find(testid).text());
  const waiting = () => m.wrapper.findAllComponents(IonButton).find((button) => button.attributes('data-testid') === 'quote-sheet-save')?.props('disabled');
  return { ...m, text, waiting, updates: () => m.sent().filter((call) => call.path === UPDATE) };
}

describe('QuoteSheetPage: a quote whose VAT changed', () => {
  it('says so before it is saved, with the total it will be saved with, and no more once saved', async () => {
    const s = await setup({ ...CATALOG, status: 'draft' });
    await s.result(RATES, genericAt('22.00'));
    expect(s.text('quote-sheet-tax-changed')).toBe('The VAT changed since the quote was saved: the total you see is the one it will have when you save it.');
    expect(s.text('sheet-totals-total')).toMatch(/€976\.00$/);
    s.answerBy({ [UPDATE]: [200, { ...CATALOG, status: 'draft', total_amount: 97600, lines: [{ ...CATALOG.lines[0], tax_rate: '22.00' }] }] });
    await click(s.find('quote-sheet-save').element);
    await flush();
    expect(s.find('quote-sheet-tax-changed').exists()).toBe(false);
  });

  it('moved to a day with another rate, its total follows before it is saved, and «Save» waits for it', async () => {
    const s = await setup({ ...CATALOG, status: 'draft' });
    await s.result(RATES, genericAt('21.00'));
    expect(s.text('sheet-totals-total')).toMatch(/€968\.00$/);
    s.wrapper.findComponent(QuoteHeadDates).vm.$emit('update:date', '2026-12-10');
    await nextTick();
    expect(s.waiting()).toBe(true);
    await s.reopen();
    await s.result(RATES, genericAt('22.00'), { date: '2026-12-10' });
    expect(s.text('sheet-totals-total')).toMatch(/€976\.00$/);
    expect(s.waiting()).toBe(false);
  });

  it('with an equivalence surcharge, its total adds it and says it on a row of its own', async () => {
    const s = await setup({ ...CATALOG, status: 'draft' });
    await s.result(RATES, genericAt('21.00', '5.20'));
    const rows = s.wrapper.findAll('[data-testid=sheet-totals-rate]').map((row) => row.findAll('td').map((cell) => plain(cell.text()).replace(/\s+/g, ' ')).join(' | '));
    expect(rows).toEqual(['VAT 21% (€800.00) | €168.00', 'Equivalence surcharge 5.2% (€800.00) | €41.60']);
    expect(s.text('sheet-totals-total')).toMatch(/€1,009\.60$/);
  });
});

describe.each(['accepted', 'rejected', 'invoiced'] as const)('QuoteSheetPage: a quote %s whose VAT changed since', (status) => {
  const LOCKED: QuoteOut = { ...CATALOG, status, decided_at: '2026-11-25T09:30:00Z' };

  it('says nothing of it, asks for no other rate and shows what it kept', async () => {
    const s = await setup(LOCKED);
    expect(s.params(RATES)).toEqual([{ categories: [] }]);
    expect(s.find('quote-sheet-tax-changed').exists()).toBe(false);
    expect(s.find('quote-sheet-document').exists()).toBe(true);
  });

  it('downloads its PDF without saving it', async () => {
    const s = await setup(LOCKED);
    const saved = browserDownloads();
    s.answerBy({ '/api/invoice/quotes/pdf': [200, { filename: 'PRE-2026-000001.pdf', content_type: 'application/pdf', content_base64: btoa('%PDF-1.7') }] });
    await click(s.find('quote-sheet-pdf').element);
    await flush();
    expect(s.updates()).toEqual([]);
    expect(saved.map((file) => file.name)).toEqual(['PRE-2026-000001.pdf']);
    expect(s.find('quote-sheet-failure').exists()).toBe(false);
  });

  it('opens its email without saving it', async () => {
    const s = await setup(LOCKED);
    await click(s.find('quote-sheet-email').element);
    await flush();
    expect(s.updates()).toEqual([]);
    expect(s.wrapper.findComponent(SendEmailModal).props('open')).toBe(true);
    expect(s.find('quote-sheet-failure').exists()).toBe(false);
  });
});

it('QuoteSheetPage: whoever only looks at a pending quote whose VAT changed sees what it kept', async () => {
  const s = await setup({ ...CATALOG, status: 'pending' }, LOOKER);
  expect(s.params(RATES)).toEqual([{ categories: [] }]);
  expect(s.find('quote-sheet-tax-changed').exists()).toBe(false);
});
