// What the open quote does besides changing and answering it: «Download PDF» (INVOICE-F33) for whoever sees it, «Send by
// email» (INVOICE-F34) for whoever makes quotes, with what became of each email, and «Convert into invoice» (INVOICE-F35)
// on an accepted one for whoever also issues invoices, which opens the invoice; an invoiced one names its invoice.
import { toastError } from '@erplora/ui/shell';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { browserDownloads, outOfTheApp } from '../../../../base/frontend/__tests__/app-download';
import { accessibleName } from '../../../../base/frontend/__tests__/mount-base';
import { click, flush, type MountOptions, mountInvoice, OWNER, redNotices } from '../__tests__/mount-invoice';
import { QUOTE } from '../__tests__/quote';
import QuoteConvertModal from '../components/QuoteConvertModal.vue';
import SendEmailModal from '../components/SendEmailModal.vue';
import { plain } from '../lib/format';
import type { InvoiceEmailOut } from '../operations/emails';
import type { QuoteOut } from '../operations/quotes';
import QuoteDetailPage from './QuoteDetailPage.vue';

const MAKER = withMenu('invoice', { ...OWNER, permissions: [...OWNER.permissions, 'invoice.view_quote', 'invoice.add_quote'] });
const QUOTER = withMenu('invoice', { ...OWNER, permissions: ['invoice.view_quote', 'invoice.add_quote', 'customer.view'] });
const LOOKER = withMenu('invoice', { ...OWNER, permissions: ['invoice.view_invoice', 'invoice.view_quote'] });
const ACCEPTED: QuoteOut = { ...QUOTE, status: 'accepted', decided_at: '2026-11-21T09:30:00Z' };
const INVOICED: QuoteOut = { ...ACCEPTED, status: 'invoiced', invoice: { id: 'i9', number: 'FACT-2026-000009' } };
const FILE = { filename: 'PRE-2026-000001.pdf', content_type: 'application/pdf', content_base64: btoa('%PDF-1.7 q') };
const SENT: InvoiceEmailOut = { id: 'e1', to: 'lema@example.com', status: 'sent', requested_at: '2026-11-24T11:00:00Z', sent_at: '2026-11-24T11:00:05Z', reason: '' };
const FAILED: InvoiceEmailOut = { ...SENT, id: 'e2', status: 'failed', sent_at: null, reason: 'That address does not accept the email.' };
const EMAILS = 'invoice.quote_email.list';

afterEach(() => {
  outOfTheApp();
  vi.restoreAllMocks();
});

async function opened(quote: QuoteOut = QUOTE, options: MountOptions = {}) {
  const m = await mountInvoice(QuoteDetailPage, { path: '/invoice/quotes/q1', props: { id: 'q1' }, session: MAKER, ...options });
  await m.live();
  await m.result('invoice.quote.get', quote);
  const text = (testid: string) => plain(m.find(testid).text());
  const said = () => m.wrapper.findAll('[data-testid="quote-detail-emailed"]').map((line) => plain(line.text()));
  return { ...m, text, said };
}

describe('QuoteDetailPage: «Download PDF»', () => {
  it('asks the server for the quote’s PDF and saves it under its name, also for whoever only looks', async () => {
    const s = await opened(QUOTE, { session: LOOKER });
    const asked: URL[] = [];
    s.net.onApi(({ url }) => {
      asked.push(new URL(url, 'http://localhost'));
      return Response.json(FILE);
    });
    const saved = browserDownloads();
    const button = s.find('quote-detail-pdf');
    expect([accessibleName(button.element), plain(button.text())]).toEqual(['Download PDF', '']);
    await button.trigger('click');
    await flush();
    await flush();
    expect(asked.map((url) => [url.pathname, Object.fromEntries(url.searchParams)])).toEqual([['/api/invoice/quotes/pdf', { quote_id: 'q1' }]]);
    expect(saved.map((file) => file.name)).toEqual(['PRE-2026-000001.pdf']);
    expect(await saved[0].blob.text()).toBe('%PDF-1.7 q');
  });

  it('says why when there is no PDF', async () => {
    const s = await opened();
    s.answer(503, { error: { code: 'invoice.pdf_unavailable', message: 'The PDF cannot be made right now. Try again later.' } });
    browserDownloads();
    await s.find('quote-detail-pdf').trigger('click');
    await flush();
    await flush();
    expect(toastError).toHaveBeenCalledWith('The PDF could not be downloaded: The PDF cannot be made right now. Try again later.');
  });
});

describe('QuoteDetailPage: «Send by email»', () => {
  it('follows the emails of this quote', async () => {
    const s = await opened();
    expect(s.params(EMAILS)).toEqual([{ quote_id: 'q1' }]);
  });

  it('opens the window of this quote with the customer’s email, for whoever makes quotes', async () => {
    const s = await opened(ACCEPTED, { session: QUOTER });
    await s.result(EMAILS, { customer_email: 'lema@example.com', emails: [] });
    const button = s.find('quote-detail-email');
    expect([accessibleName(button.element), plain(button.text())]).toEqual(['Send by email', '']);
    const window = s.wrapper.findComponent(SendEmailModal);
    expect(window.props()).toMatchObject({ open: false, document: { id: 'q1', number: 'PRE-2026-000001' }, kind: 'quote', proposed: 'lema@example.com' });
    await button.trigger('click');
    expect(window.props('open')).toBe(true);
  });

  it('says to whom and when each email went, and why the last one did not leave', async () => {
    const s = await opened();
    await s.result(EMAILS, { customer_email: '', emails: [FAILED, SENT] });
    expect(s.said()[0]).toBe('Not sent to lema@example.com');
    expect(s.said()[1]).toMatch(/^Sent to lema@example\.com on .*2026/);
    const notice = s.find('quote-detail-email-failed');
    expect(notice.text()).toContain('The quote was not sent by email');
    expect(notice.text()).toContain('That address does not accept the email.');
    expect(redNotices(s)).toBe(1);
  });

  it('whoever only looks sees what was sent and sends nothing', async () => {
    const s = await opened(QUOTE, { session: LOOKER });
    await s.result(EMAILS, { customer_email: null, emails: [SENT] });
    expect(s.find('quote-detail-email').exists()).toBe(false);
    expect(s.wrapper.findComponent(SendEmailModal).exists()).toBe(false);
    expect(s.said()).toHaveLength(1);
  });
});

describe('QuoteDetailPage: «Convert into invoice»', () => {
  it('an accepted quote offers it to whoever makes quotes and issues invoices, and opens its window', async () => {
    const s = await opened(ACCEPTED);
    const button = s.find('quote-detail-convert');
    expect(plain(button.text())).toBe('Convert into invoice');
    await click(button.element);
    expect(s.wrapper.findComponent(QuoteConvertModal).props()).toMatchObject({ open: true, quote: ACCEPTED });
  });

  it.each([
    ['a pending quote', QUOTE, MAKER],
    ['a rejected quote', { ...ACCEPTED, status: 'rejected' as const }, MAKER],
    ['whoever does not issue invoices', ACCEPTED, QUOTER],
    ['whoever only looks', ACCEPTED, LOOKER],
  ])('is not offered for %s', async (_who, quote, session) => {
    const s = await opened(quote, { session });
    expect(s.find('quote-detail-convert').exists()).toBe(false);
  });

  it('once issued, opens the invoice', async () => {
    const s = await opened(ACCEPTED);
    const push = vi.spyOn(s.router, 'push');
    s.wrapper.findComponent(QuoteConvertModal).vm.$emit('converted', INVOICED);
    await flush();
    expect(push).toHaveBeenCalledWith('/invoice/invoices/i9');
  });

  it('an invoiced quote names its invoice, which opens it, and offers it no more', async () => {
    const s = await opened(INVOICED);
    expect(s.text('quote-detail-status')).toBe('Invoiced');
    expect(s.wrapper.find('[data-testid="quote-detail-invoice"]').element.closest('div')?.querySelector('dt')?.textContent).toBe('Invoice');
    const push = vi.spyOn(s.router, 'push');
    await click(s.find('quote-detail-invoice-link').element);
    expect(push).toHaveBeenCalledWith('/invoice/invoices/i9');
    expect(s.find('quote-detail-convert').exists()).toBe(false);
  });

  it('speaks Spanish', async () => {
    const s = await opened(ACCEPTED, { locale: 'es' });
    expect(plain(s.find('quote-detail-convert').text())).toBe('Convertir en factura');
    expect(accessibleName(s.find('quote-detail-pdf').element)).toBe('Descargar PDF');
    expect(accessibleName(s.find('quote-detail-email').element)).toBe('Enviar por correo');
    await s.result(EMAILS, { customer_email: '', emails: [FAILED] });
    expect(s.find('quote-detail-email-failed').text()).toContain('El presupuesto no se ha enviado por correo');
    expect(s.said()).toEqual(['No enviado a lema@example.com']);
  });
});
