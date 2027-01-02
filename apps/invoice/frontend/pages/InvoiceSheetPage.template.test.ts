// The manual invoice's sheet and its template (INVOICE-F39): a new one starts with its texts, its logo and its colour and
// is issued with it; the invoice of a quote shows the quote's, which is not chosen here.
import { describe, expect, it, vi } from 'vitest';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { ACCEPTED, CONVERT } from '../__tests__/invoice-sheet';
import { CREATED, CustomerSearchStub, DEFAULTS, ISSUE, RECIPIENT, SeriesSelectStub, seriesPicker } from '../__tests__/invoice-create';
import { business, click, flush, mountInvoice, OWNER } from '../__tests__/mount-invoice';
import { screen } from '../__tests__/screen';
import { overlayStub } from '../__tests__/sheet';
import { NO_TEMPLATES, RENOVATIONS, RENOVATIONS_SENT, TEMPLATE_READ, templateList, WEDDINGS, WEDDINGS_SENT } from '../__tests__/template';
import RecipientFields from '../components/RecipientFields.vue';
import { plain } from '../lib/format';
import InvoiceSheetPage from './InvoiceSheetPage.vue';

vi.mock('@erplora/ui/shell', (actual) => import('../../../../base/frontend/__tests__/narrow-page').then((m) => m.shellWithNarrowPage(actual)));
vi.mock('../../../../base/frontend/lib/desktop', () => import('../__tests__/screen'));

const KEEPER = withMenu('invoice', { ...OWNER, permissions: [...OWNER.permissions, 'invoice.view_quote', 'invoice.add_quote'] });

async function setup(options: { quoteId?: string; list?: unknown } = {}) {
  const { quoteId } = options;
  Object.assign(screen, { phone: false, desktop: true });
  const m = await mountInvoice(InvoiceSheetPage, {
    path: quoteId ? `/invoice/quotes/${quoteId}/invoice` : '/invoice/invoices/new',
    props: quoteId ? { quoteId } : {},
    session: KEEPER,
    stubs: { SeriesSelect: SeriesSelectStub, CustomerSearch: CustomerSearchStub, IonPopover: overlayStub('IonPopover') },
    answers: { [TEMPLATE_READ]: [200, RENOVATIONS] },
  });
  await m.live();
  await m.result('base.business.get', business({ logo_url: WEDDINGS.logo_url }));
  await m.result(DEFAULTS, { tax_rate: '21.00' });
  await m.result('invoice.template.list', options.list ?? templateList());
  await flush();
  if (quoteId) await m.result('invoice.quote.get', { ...ACCEPTED, customer_id: null, template: { id: 't2', name: 'Weddings' } });
  await flush();
  if (m.find('invoice-sheet-paper').exists()) await seriesPicker(m)('FACT', 'F1');
  const paper = () => (m.find('invoice-sheet-paper').element as HTMLElement).style.getPropertyValue('--invoice-paper-color');
  async function issue(path: string, answer: unknown): Promise<Record<string, unknown>> {
    m.wrapper.findComponent(RecipientFields).vm.$emit('update:modelValue', RECIPIENT);
    if (!quoteId) {
      await m.find('sheet-row-1-description').setValue('Course');
      await m.find('sheet-row-1-price').setValue('100');
    }
    await flush();
    m.answerBy({ [path]: [201, answer] });
    await click(m.find('invoice-sheet-issue').element);
    await flush();
    return m.sent().find((sent) => sent.path === path)?.body as Record<string, unknown>;
  }
  return { ...m, paper, issue };
}

describe('InvoiceSheetPage and its template', () => {
  it('a new one starts with the texts, the logo and the colour of the template for new documents, and is issued with it', async () => {
    const s = await setup();
    expect([s.paper(), s.find('sheet-logo').attributes('src')]).toEqual(['#aa3300', RENOVATIONS.logo_url]);
    expect(plain(s.find('sheet-template').text())).toBe('Renovations');
    expect(await s.issue(ISSUE, CREATED)).toMatchObject({ template_id: 't1', notes: 'Thank you', blocks: RENOVATIONS_SENT });
  });

  it('with nothing written, another one chosen brings its texts', async () => {
    const s = await setup();
    s.answerBy({ [TEMPLATE_READ]: [200, WEDDINGS] });
    await click(s.find('sheet-template').element);
    await click(s.find('sheet-template-menu-t2').element);
    await flush();
    expect(s.paper()).toBe('#225588');
    expect(await s.issue(ISSUE, CREATED)).toMatchObject({ template_id: 't2', notes: '', blocks: WEDDINGS_SENT });
  });

  it('without templates is as it was: the business’s logo, the theme’s colour and no texts', async () => {
    const s = await setup({ list: NO_TEMPLATES });
    expect([s.paper(), s.find('sheet-logo').attributes('src'), s.find('sheet-template').exists()]).toEqual(['', WEDDINGS.logo_url, false]);
    const body = await s.issue(ISSUE, CREATED);
    expect(body).toMatchObject({ notes: '', blocks: [] });
    expect(body).not.toHaveProperty('template_id');
  });

  it('the invoice of a quote shows the quote’s, with the quote’s texts, and it is not chosen here', async () => {
    const s = await setup({ quoteId: 'q1' });
    expect([s.paper(), s.find('sheet-logo').attributes('src'), s.find('sheet-template').exists()]).toEqual(['#225588', WEDDINGS.logo_url, false]);
    expect(s.find('sheet-more').exists()).toBe(true);
    const body = await s.issue(CONVERT, { ...ACCEPTED, status: 'invoiced', invoices: [{ id: 'i9', number: 'FACT-2026-000009', can_open: true }] });
    expect(body).toMatchObject({ quote_id: 'q1', blocks: [{ kind: 'lines' }, { kind: 'text', title: 'Scope', body: 'Two days' }] });
    expect(body).not.toHaveProperty('template_id');
  });
});
