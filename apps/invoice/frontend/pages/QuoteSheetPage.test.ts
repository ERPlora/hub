// The quote's sheet as a page (INVOICE-F36, F37, F30, F33 to F35): a new quote written from scratch and saved, a saved
// one opened as it is with its status and what can be done with it, one no longer written (answered or invoiced, or for
// whoever only looks) shown as the A4 the server prints, and what the page says while it loads, when the quote is not
// found and when it cannot be saved.
import { AppPage, unsavedOn } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { accessibleName } from '../../../../base/frontend/__tests__/mount-base';
import { browserDownloads, outOfTheAppAfterEach } from '../../../../base/frontend/__tests__/app-download';
import { SENT } from '../__tests__/emails';
import { business, click, errorFrame, flush, type MountOptions, mountInvoice, OWNER } from '../__tests__/mount-invoice';
import { QUOTE } from '../__tests__/quote';
import { NO_TEMPLATES } from '../__tests__/template';
import PageFrame from '../../../../base/frontend/components/PageFrame.vue';
import SendEmailModal from '../components/SendEmailModal.vue';
import { plain } from '../lib/format';
import type { QuoteOut } from '../operations/quotes';
import QuoteSheetPage from './QuoteSheetPage.vue';

const mocks = vi.hoisted(() => ({ confirm: vi.fn() }));
vi.mock('@erplora/ui/components', async (importOriginal) =>
  (await import('../../../../base/frontend/__tests__/confirm')).componentsConfirmingWith(importOriginal, mocks.confirm),
);
beforeEach(() => mocks.confirm.mockReset());

const MAKER = withMenu('invoice', { ...OWNER, permissions: [...OWNER.permissions, 'invoice.view_quote', 'invoice.add_quote'] });
const LOOKER = withMenu('invoice', { ...OWNER, permissions: ['invoice.view_invoice', 'invoice.view_quote'] });
/** A role of the business's own that makes quotes and issues no invoices, as a sales rep's. */
const SALES_REP = withMenu('invoice', {
  ...OWNER,
  apps: [{ label: 'inventory', state: 'on' }],
  permissions: ['invoice.view_quote', 'invoice.add_quote', 'tax.view', 'inventory.view_product'],
});
const QUOTE_CATALOG = '/api/invoice/quotes/catalog';
const DRAFT: QuoteOut = { ...QUOTE, status: 'draft', customer_id: null };
const ACCEPTED: QuoteOut = { ...QUOTE, status: 'accepted', customer_id: null, decided_at: '2026-11-25T09:30:00Z' };

outOfTheAppAfterEach();

async function setup(id: string | undefined, options: MountOptions = {}) {
  const m = await mountInvoice(QuoteSheetPage, { path: id ? `/invoice/quotes/${id}` : '/invoice/quotes/new', props: id ? { id } : {}, session: MAKER, ...options });
  const call = await m.live();
  await m.result('base.business.get', business());
  await m.result('invoice.quote.line_defaults', { tax_rate: '21.00' });
  if (!id) await m.result('invoice.template.list', NO_TEMPLATES);
  const text = (testid: string) => plain(m.find(testid).text());
  const named = (testid: string) => [accessibleName(m.find(testid).element), plain(m.find(testid).text())];
  return { ...m, call, text, named };
}

describe('QuoteSheetPage: a quote whose VAT changed', () => {
  const VAT_CHANGED = { lines: [{ ...QUOTE.lines[0], tax_category_key: 'product.generic', product_id: 'p1', current_tax_rate: '22.00' }] };

  it('says so before it is saved, with the total it will be saved with, and no more once saved', async () => {
    const s = await setup('q1');
    await s.result('invoice.quote.get', { ...DRAFT, ...VAT_CHANGED });
    expect(s.text('quote-sheet-tax-changed')).toBe('The VAT changed since the quote was saved: the total you see is the one it will have when you save it.');
    expect(s.text('sheet-totals-total')).toMatch(/€976\.00$/);
    s.answerBy({ '/api/invoice/quotes/update': [200, { ...DRAFT, lines: [{ ...VAT_CHANGED.lines[0], tax_rate: '22.00' }] }] });
    await click(s.find('quote-sheet-save').element);
    await flush();
    expect(s.find('quote-sheet-tax-changed').exists()).toBe(false);
  });

  it('says nothing of it on an accepted one, which keeps the total its customer accepted', async () => {
    const s = await setup('q1');
    await s.result('invoice.quote.get', { ...ACCEPTED, ...VAT_CHANGED });
    expect(s.find('quote-sheet-tax-changed').exists()).toBe(false);
  });
});

describe('QuoteSheetPage: a new quote', () => {
  it('opens a blank sheet with one item to write and Save', async () => {
    const s = await setup(undefined);
    expect(s.wrapper.findComponent(AppPage).props('title')).toBe('New quote');
    expect(s.find('sheet-heading').text()).toBe('Quote');
    expect(s.find('sheet-number').text()).toBe('—');
    expect(s.wrapper.findAll('.sheet-row--item')).toHaveLength(1);
    expect(s.find('quote-sheet-save').text()).toBe('Save');
    expect(s.find('quote-sheet-pdf').exists()).toBe(false);
    expect(s.find('quote-sheet-status').exists()).toBe(false);
  });

  it('whoever makes quotes and issues no invoices starts an item at the general rate, under the issuer and with the catalog', async () => {
    const s = await setup(undefined, { session: SALES_REP, answers: { [QUOTE_CATALOG]: [200, { sources: ['product'], rows: [] }] } });
    await s.result('invoice.quote.issuer', { configured: true, legal_name: 'Peluquería Ana SL', vat_number: 'B12345674', address_line: 'Calle Mayor 1' });
    expect((s.find('sheet-row-1-rate').element as HTMLInputElement).value).toBe('21');
    const issuer = s.find('sheet-issuer').findAll('strong, span').map((part) => part.text());
    expect(issuer).toEqual(['Peluquería Ana SL', 'B12345674', 'Calle Mayor 1']);
    expect(s.sent().map((sent) => sent.path)).toContain(QUOTE_CATALOG);
    expect(s.find('sheet-add-catalog').exists()).toBe(true);
  });

  it('adds up what is typed as it is typed', async () => {
    const s = await setup(undefined);
    await s.find('sheet-row-1-description').setValue('Analysis');
    await s.find('sheet-row-1-qty').setValue('4');
    await s.find('sheet-row-1-price').setValue('45');
    await flush();
    expect(s.text('sheet-row-1-amount')).toBe('€180.00');
    expect(s.text('sheet-totals-total')).toMatch(/€217\.80$/);
  });

  it('says what is missing instead of saving, and keeps what was typed', async () => {
    const s = await setup(undefined);
    await click(s.find('quote-sheet-save').element);
    await flush();
    expect(s.sent()).toEqual([]);
    expect(s.text('quote-sheet-failure')).toContain('Some parts of the quote are not complete yet.');
    expect(s.text('sheet-customer-error')).toBe('Enter the customer’s name or choose their card.');
    expect(s.find('sheet-row-1-error').exists()).toBe(false);
    expect(s.text('sheet-lines-error')).toBe('Add at least one item.');
    expect(s.find('sheet-row-1').exists()).toBe(true);
  });

  it('an item with a description but no price is still said under its row, and nothing is sent', async () => {
    const s = await setup(undefined);
    await s.find('sheet-customer-name').setValue('Bodas Mar');
    await s.find('sheet-row-1-description').setValue('Analysis');
    await click(s.find('quote-sheet-save').element);
    await flush();
    expect(s.sent()).toEqual([]);
    expect(s.text('sheet-row-1-error')).toBe('Write its description, quantity, price and rate.');
    expect(s.find('sheet-lines-error').exists()).toBe(false);
  });
});

describe('QuoteSheetPage: a saved quote', () => {
  it('loads with the shape of the sheet, then opens it as it is with its status', async () => {
    const s = await setup('q1');
    const title = () => s.wrapper.findComponent(AppPage).props('title');
    expect(s.find('quote-sheet-loading').exists()).toBe(true);
    expect(title()).toBe('Invoicing');
    await s.result('invoice.quote.get', DRAFT);
    expect(s.find('quote-sheet-loading').exists()).toBe(false);
    expect(title()).toBe('Quote PRE-2026-000001');
    expect(s.text('quote-sheet-status')).toBe('Draft');
    expect(s.text('sheet-number')).toBe('PRE-2026-000001');
    expect((s.find('sheet-customer-name').element as HTMLInputElement).value).toBe('Reformas Lema SL');
  });

  it('a draft offers the PDF, the email, marking it sent and answering it, each by its icon alone', async () => {
    const s = await setup('q1');
    await s.result('invoice.quote.get', DRAFT);
    expect(s.named('quote-sheet-pdf')).toEqual(['Download PDF', '']);
    expect(s.named('quote-sheet-email')).toEqual(['Send by email', '']);
    expect(s.named('quote-sheet-mark-sent')).toEqual(['Mark as sent', '']);
    expect(s.named('quote-sheet-accept')).toEqual(['Mark as accepted', '']);
    expect(s.named('quote-sheet-reject')).toEqual(['Mark as rejected', '']);
    expect(s.find('quote-sheet-convert').exists()).toBe(false);
    await click(s.find('quote-sheet-email').element);
    expect(s.wrapper.findComponent(SendEmailModal).props('open')).toBe(true);
  });

  it('says to whom and when each email went', async () => {
    const s = await setup('q1');
    await s.result('invoice.quote.get', { ...DRAFT, status: 'pending' });
    const sent = { id: 'e1', to: 'lema@example.com', status: 'sent', requested_at: '2026-11-24T11:00:00Z', sent_at: '2026-11-24T11:00:05Z', reason: '', copied: true, copy_error: '' };
    await s.result('invoice.quote_email.list', { customer_email: 'lema@example.com', emails: [sent] });
    expect(s.text('quote-sheet-emailed')).toMatch(/^Sent to lema@example\.com on .*2026/);
    expect(accessibleName(s.find('quote-sheet-emailed-action').element)).toBe('Download the sent PDF');
  });

  it('each email that kept its PDF downloads it from its line', async () => {
    const s = await setup('q1');
    await s.result('invoice.quote.get', { ...DRAFT, status: 'pending' });
    await s.result('invoice.quote_email.list', { customer_email: '', emails: [{ ...SENT, id: 'e7' }] });
    const asked: URL[] = [];
    s.net.onApi(({ url }) => {
      asked.push(new URL(url, 'http://localhost'));
      return Response.json({ filename: 'PRE-2026-000001.pdf', content_type: 'application/pdf', content_base64: btoa('%PDF-1.7 sent') });
    });
    const saved = browserDownloads();
    await click(s.find('quote-sheet-emailed-action').element);
    await flush();
    await flush();
    expect(asked.map((url) => [url.pathname, Object.fromEntries(url.searchParams)])).toEqual([['/api/invoice/quote_emails/copy', { quote_id: 'q1', email_id: 'e7' }]]);
    expect(saved.map((file) => file.name)).toEqual(['PRE-2026-000001.pdf']);
  });

  it('a pending quote is no longer marked as sent', async () => {
    const s = await setup('q1');
    await s.result('invoice.quote.get', { ...DRAFT, status: 'pending' });
    expect(s.find('quote-sheet-mark-sent').exists()).toBe(false);
    expect(s.find('quote-sheet-accept').exists()).toBe(true);
  });

  it('an accepted quote is the A4 the server prints of it, says when it was accepted and opens the sheet of its invoice', async () => {
    const s = await setup('q1');
    await s.result('invoice.quote.get', ACCEPTED);
    expect(s.find('quote-sheet-paper').exists()).toBe(false);
    expect(s.wrapper.findComponent(PageFrame).props()).toMatchObject({ src: '/api/invoice/quotes/page?quote_id=q1', title: 'Quote PRE-2026-000001' });
    expect(s.find('quote-sheet-save').exists()).toBe(false);
    expect(s.text('quote-sheet-answered')).toContain('Accepted on');
    expect(s.find('quote-sheet-accept').exists()).toBe(false);
    expect(s.text('quote-sheet-convert')).toBe('Convert into invoice');
    await click(s.find('quote-sheet-convert').element);
    await flush();
    expect(s.router.currentRoute.value.fullPath).toBe('/invoice/quotes/q1/invoice');
  });

  it.each([
    ['accepted', 'Aceptado el 1/12/2026'],
    ['rejected', 'Rechazado el 1/12/2026'],
  ] as const)('a quote %s past midnight says the day it was in the business, not the day before of UTC (hub#3967)', async (status, said) => {
    const s = await setup('q1', { locale: 'es' });
    await s.result('invoice.quote.get', { ...ACCEPTED, status, decided_at: '2026-11-30T23:24:00Z' });
    expect(s.text('quote-sheet-answered')).toContain(said);
  });

  it('a quote invoiced in part says so with each of its invoices, and still opens the sheet of the next one', async () => {
    const s = await setup('q1');
    const invoices = [
      { id: 'i1', number: 'FACT-2026-000001', can_open: true },
      { id: 'i2', number: 'FACT-2026-000002', can_open: true },
    ];
    await s.result('invoice.quote.get', { ...ACCEPTED, status: 'partially_invoiced', invoices });
    expect(s.text('quote-sheet-status')).toBe('Partially invoiced');
    expect(s.text('quote-sheet-answered')).toContain('Partially invoiced in FACT-2026-000001 and FACT-2026-000002');
    const links = s.wrapper.findAllComponents(IonButton).filter((button) => button.attributes('data-testid') === 'quote-sheet-invoice-link');
    expect(links.map((link) => [plain(link.text()), link.props('routerLink')])).toEqual([
      ['FACT-2026-000001', '/invoice/invoices/i1'],
      ['FACT-2026-000002', '/invoice/invoices/i2'],
    ]);
    expect(s.text('quote-sheet-convert')).toBe('Convert into invoice');
  });

  it('names every invoice and offers a button only for the ones whoever looks may open', async () => {
    const s = await setup('q1');
    const theirs = { id: 'i1', number: 'FACT-2026-000001', can_open: false };
    await s.result('invoice.quote.get', { ...ACCEPTED, status: 'invoiced', invoices: [theirs, { id: 'i2', number: 'FACT-2026-000002', can_open: true }] });
    expect(s.text('quote-sheet-answered')).toContain('Invoiced in FACT-2026-000001 and FACT-2026-000002');
    expect(s.wrapper.findAll('[data-testid=quote-sheet-invoice-link]').map((link) => plain(link.text()))).toEqual(['FACT-2026-000002']);

    await s.result('invoice.quote.get', { ...ACCEPTED, status: 'invoiced', invoices: [theirs] });
    expect(s.text('quote-sheet-answered')).toContain('Invoiced in FACT-2026-000001');
    expect(s.find('quote-sheet-invoice-link').exists()).toBe(false);
  });

  it('a quote invoiced in full names its invoices and is no longer converted', async () => {
    const s = await setup('q1', { locale: 'es' });
    await s.result('invoice.quote.get', { ...ACCEPTED, status: 'invoiced', invoices: [{ id: 'i1', number: 'FACT-2026-000001', can_open: true }] });
    expect([s.text('quote-sheet-status'), s.find('quote-sheet-convert').exists()]).toEqual(['Facturado', false]);
    expect(s.text('quote-sheet-answered')).toContain('Facturado en FACT-2026-000001');
  });

  it('whoever only looks sees its A4 and downloads its PDF', async () => {
    const s = await setup('q1', { session: LOOKER });
    await s.result('invoice.quote.get', DRAFT);
    expect(s.find('quote-sheet-paper').exists()).toBe(false);
    expect(s.wrapper.findComponent(PageFrame).props('src')).toBe('/api/invoice/quotes/page?quote_id=q1');
    expect(s.find('quote-sheet-pdf').exists()).toBe(true);
    expect(s.find('quote-sheet-email').exists()).toBe(false);
    expect(s.find('quote-sheet-mark-sent').exists()).toBe(false);
  });

  it('says so when the quote does not exist', async () => {
    const s = await setup('q404');
    s.call.push(errorFrame(s.subId('invoice.quote.get'), 'invoice.quote_not_found'));
    await flush();
    expect(s.text('quote-sheet-load-error')).toContain('Quote not found');
    expect(s.wrapper.findComponent(AppPage).props('title')).toBe('Invoicing');
  });

  it('asks before leaving what was written unsaved, and leaves at once with nothing to lose', async () => {
    const s = await setup('q1');
    await s.result('invoice.quote.get', DRAFT);
    const holds = () => unsavedOn(s.wrapper.findComponent(AppPage).element);
    expect(holds()).toBe(false);
    await s.find('sheet-contact').setValue('Coral Verde');
    expect(holds()).toBe(true);
  });

  it('says under «Attention of» and under the footnote what the server refused of them', async () => {
    const s = await setup('q1');
    await s.result('invoice.quote.get', DRAFT);
    await s.find('sheet-contact').setValue('Coral Verde');
    const fields = { customer_contact: 'Too long.', notes: 'Far too long.' };
    s.answerBy({ '/api/invoice/quotes/update': [422, { error: { code: 'invalid_payload', message: 'Check the highlighted details.', fields } }] });
    await click(s.find('quote-sheet-save').element);
    await flush();
    expect([s.text('sheet-contact-error'), s.text('sheet-footnote-error')]).toEqual(['Too long.', 'Far too long.']);
  });

  it('keeps what was written when it cannot be saved, with Retry', async () => {
    const s = await setup('q1');
    await s.result('invoice.quote.get', DRAFT);
    await s.find('sheet-contact').setValue('Coral Verde');
    s.answerBy({ '/api/invoice/quotes/update': [503, { error: { code: 'internal_error', message: '' } }] });
    await click(s.find('quote-sheet-save').element);
    await flush();
    expect(s.text('quote-sheet-failure')).toContain('The quote could not be saved');
    expect(s.text('quote-sheet-failure')).toContain('Your changes are still on the sheet.');
    expect((s.find('sheet-contact').element as HTMLInputElement).value).toBe('Coral Verde');
    s.answerBy({ '/api/invoice/quotes/update': [200, { ...DRAFT, customer_contact: 'Coral Verde' }] });
    await click(s.find('quote-sheet-retry').element);
    await flush();
    expect(s.sent().filter((call) => call.path === '/api/invoice/quotes/update')).toHaveLength(2);
    expect(s.find('quote-sheet-failure').exists()).toBe(false);
  });
});
