// The quote's sheet and the assistant (INVOICE-F40): while it can be written, the page offers the assistant its tool; what
// the assistant proposes waits on the sheet out of the total until accepted or undone, proposing sends nothing, and
// «Save» keeps what was accepted. Whoever only looks, an answered quote and a sheet not yet painted offer nothing.
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { customerRow, DETAIL } from '../../../customer/frontend/__tests__/fixtures';
import { business, click, flush, type MountOptions, mountInvoice, OWNER, page } from '../__tests__/mount-invoice';
import { QUOTE } from '../__tests__/quote';
import { NO_TEMPLATES } from '../__tests__/template';
import { forgetPageTools, offered, proposeOnPage } from '../__tests__/page-tools';
import { plain } from '../lib/format';
import type { QuoteOut } from '../operations/quotes';
import QuoteSheetPage from './QuoteSheetPage.vue';

vi.mock('@erplora/ui/components', async (importOriginal) => (await import('../__tests__/page-tools')).componentsCatchingPageTools(importOriginal));

const MAKER = withMenu('invoice', { ...OWNER, permissions: [...OWNER.permissions, 'invoice.view_quote', 'invoice.add_quote'] });
const LOOKER = withMenu('invoice', { ...OWNER, permissions: ['invoice.view_invoice', 'invoice.view_quote'] });
const CREATE = '/api/invoice/quotes';
const UPDATE = '/api/invoice/quotes/update';

beforeEach(forgetPageTools);

async function setup(id?: string, options: MountOptions & { quote?: QuoteOut; templates?: boolean } = {}) {
  const m = await mountInvoice(QuoteSheetPage, { path: id ? `/invoice/quotes/${id}` : '/invoice/quotes/new', props: id ? { id } : {}, session: MAKER, ...options });
  await m.live();
  await m.result('base.business.get', business());
  await m.result('invoice.invoice.line_defaults', { tax_rate: '21.00' });
  if (!id && options.templates !== false) await m.result('invoice.template.list', NO_TEMPLATES);
  if (id) await m.result('invoice.quote.get', options.quote ?? { ...QUOTE, status: 'draft', customer_id: null });
  await flush();
  const text = (testid: string) => plain(m.find(testid).text());
  return { ...m, text };
}

/** What «Save» sends once the quote has its customer, as the page saves a draft. */
async function saved(s: Awaited<ReturnType<typeof setup>>) {
  await s.find('sheet-customer-name').setValue('Bodas Mar');
  s.answerBy({ [CREATE]: [200, { ...QUOTE, id: 'q9', status: 'draft' }] });
  await click(s.find('quote-sheet-save').element);
  await flush();
  return s.sent().find((sent) => sent.path === CREATE)?.body;
}

describe('QuoteSheetPage and the assistant', () => {
  it('offers its tool, and what it proposes waits on the sheet out of the total until accepted, sending nothing', async () => {
    const s = await setup();
    expect(offered()).toEqual(['invoice_sheet_propose']);
    expect(proposeOnPage({ rows: [{ description: 'Paint', price: 45 }] })).toMatchObject({ proposed: [{ where: 'at the end of the table' }] });
    await flush();
    expect(s.text('sheet-proposal-1-row-1')).toContain('Paint');
    expect(s.text('sheet-totals-total')).toMatch(/€0\.00$/);
    await click(s.find('sheet-proposal-1-accept').element);
    await flush();
    expect(s.find('sheet-proposal-1').exists()).toBe(false);
    expect(s.text('sheet-totals-total')).toMatch(/€54\.45$/);
    expect(s.sent()).toEqual([]);
  });

  it('«Save» keeps what was accepted and not what still waits', async () => {
    const s = await setup();
    await s.find('sheet-row-1-description').setValue('Work');
    await s.find('sheet-row-1-price').setValue('40');
    proposeOnPage({ rows: [{ description: 'Paint', price: 45 }] });
    proposeOnPage({ rows: [{ description: 'Gloss', price: 10 }], blocks: [{ title: 'Terms', body: 'Half now' }] });
    await flush();
    await click(s.find('sheet-proposal-1-accept').element);
    const body = (await saved(s)) as { lines: { description: string }[]; blocks: unknown[] };
    expect(body.lines.map((line) => line.description)).toEqual(['Work', 'Paint']);
    expect(body.blocks).toEqual([]);
  });

  it('a change over a row already on the sheet, accepted or typed by hand, waits over it until accepted or undone', async () => {
    const s = await setup();
    proposeOnPage({ rows: [{ description: 'Paint', price: 45 }] });
    await flush();
    await click(s.find('sheet-proposal-1-accept').element);
    await s.find('sheet-row-1-description').setValue('Work');
    await s.find('sheet-row-1-price').setValue('40');
    expect(s.text('sheet-totals-total')).toMatch(/€102\.85$/);
    const said = await proposeOnPage({ change: [{ row: 'Paint', price: 50 }, { row: 'Work', remove: true }] });
    expect(said).toMatchObject({ proposed: [], changed: [{ changed: 'row «Paint»', over: true }, { changed: 'row «Work»', over: true, removed: true }] });
    await flush();
    expect(s.find('sheet-row-1').exists()).toBe(false);
    expect([s.text('sheet-proposal-2-was'), s.text('sheet-proposal-2-now')]).toEqual(['Paint1€45.0021 %€45.00', 'Paint1€50.0021 %€50.00']);
    expect([s.text('sheet-proposal-3-was'), s.find('sheet-proposal-3-now').exists()]).toEqual(['Work1€40.0021 %€40.00', false]);
    expect(s.text('sheet-totals-total')).toMatch(/€102\.85$/);
    await click(s.find('sheet-proposal-2-accept').element);
    await click(s.find('sheet-proposal-3-undo').element);
    await flush();
    expect(s.text('sheet-totals-total')).toMatch(/€108\.90$/);
    const body = (await saved(s)) as { lines: { description: string; price: unknown }[] };
    expect(body.lines).toMatchObject([{ description: 'Work' }, { description: 'Paint', unit_price: 5000 }]);
  });

  it('a change over a row or a block of a saved draft keeps waiting after «Save», with its id, its «Accept» and its «Undo»', async () => {
    const quote = { ...QUOTE, status: 'draft' as const, customer_id: null, blocks: [{ kind: 'text' as const, title: 'Terms', body: 'Half now' }] };
    const s = await setup('q1', { quote });
    proposeOnPage({ change: [{ row: 'Hours of work', price: 45 }, { block: 'Terms', body: 'All now' }], rows: [{ description: 'Paint', price: 45 }] });
    await flush();
    const total = s.text('sheet-totals-total');
    s.answerBy({ [UPDATE]: [200, quote] });
    await click(s.find('quote-sheet-save').element);
    await flush();
    expect(s.sent().some((sent) => sent.path === UPDATE)).toBe(true);
    expect([1, 2, 3].map((id) => s.find(`sheet-proposal-${id}`).exists())).toEqual([true, true, true]);
    expect([s.text('sheet-proposal-2-was'), s.text('sheet-proposal-2-now'), s.text('sheet-totals-total')]).toEqual([
      expect.stringContaining('€40.00'),
      expect.stringContaining('€45.00'),
      total,
    ]);
    await click(s.find('sheet-proposal-2-accept').element);
    await click(s.find('sheet-proposal-3-undo').element);
    await flush();
    expect([s.find('sheet-proposal-1').exists(), s.find('sheet-proposal-2').exists(), s.find('sheet-proposal-3').exists()]).toEqual([true, false, false]);
    expect((s.find('sheet-row-1-price').element as HTMLInputElement).value).toBe('45');
    expect((s.find('sheet-block-1-body').element as HTMLTextAreaElement).value).toBe('Half now');
  });

  it('what waits on a new quote, changes over its rows and blocks among it, waits on the page of the quote its first «Save» creates', async () => {
    const s = await setup();
    await s.find('sheet-row-1-description').setValue('Work');
    await s.find('sheet-row-1-price').setValue('40');
    proposeOnPage({ blocks: [{ title: 'Terms', body: 'Half now' }] });
    await flush();
    await click(s.find('sheet-proposal-1-accept').element);
    proposeOnPage({ change: [{ row: 'Work', price: 50 }, { block: 'Terms', body: 'All now' }], rows: [{ description: 'Paint', price: 45 }] });
    await flush();
    await s.find('sheet-customer-name').setValue('Bodas Mar');
    const line = { ...QUOTE.lines[0], description: 'Work', quantity: '1.000', unit_price: '4000.00', base_amount: 4000, tax_amount: 840, total_amount: 4840 };
    const created = { ...QUOTE, id: 'q9', status: 'draft' as const, customer_id: null, lines: [line], blocks: [{ kind: 'lines' as const, title: '', body: '' }, { kind: 'text' as const, title: 'Terms', body: 'Half now' }] };
    s.answerBy({ [CREATE]: [200, created] });
    await click(s.find('quote-sheet-save').element);
    await flush();
    const other = await setup('q1');
    expect(other.find('sheet-proposal-2').exists()).toBe(false);
    const saved = await setup('q9', { quote: created });
    expect([2, 3, 4].map((id) => saved.find(`sheet-proposal-${id}`).exists())).toEqual([true, true, true]);
    expect([saved.text('sheet-proposal-4-now-text'), saved.text('sheet-totals-total')]).toEqual(['All now', expect.stringMatching(/€48\.40$/)]);
    await click(saved.find('sheet-proposal-3-accept').element);
    await flush();
    expect(saved.text('sheet-totals-total')).toMatch(/€60\.50$/);
    proposeOnPage({ rows: [{ description: 'Gloss', price: 10 }] });
    await flush();
    expect([saved.find('sheet-proposal-2').exists(), saved.find('sheet-proposal-5').exists()]).toEqual([true, true]);
    expect((await setup('q9', { quote: created })).find('sheet-proposal-2').exists()).toBe(false);
  });

  it('proposes who a document is for as the card of Customers that is them, and «Save» keeps it with who it is addressed to', async () => {
    const s = await setup();
    s.answerBy({
      '/api/customer/customers': [200, page([customerRow('c1', 'Marta Ríos', { company_name: 'Bodas Mar SL', tax_id: 'B12345678' })])],
      '/api/customer/customers/detail': [200, { ...DETAIL, id: 'c1', name: 'Marta Ríos', company_name: 'Bodas Mar SL', tax_id: 'B12345678', address: 'Calle Mayor 1', postal_code: '36201', city: 'Vigo' }],
    });
    const said = await proposeOnPage({ customer: { name: 'Bodas Mar, S.L.', tax_id: 'B-12345678', attention: 'Marta Ríos' }, rows: [{ description: 'Paint', price: 45 }] });
    expect(said).toMatchObject({ proposed: [{ rows: [{ description: 'Paint' }] }, { customer: { name: 'Bodas Mar SL', from_customers: true } }] });
    await flush();
    expect(s.text('sheet-proposal-2-customer')).toContain('Calle Mayor 1, 36201 Vigo');
    expect((s.find('sheet-customer-name').element as HTMLInputElement).value).toBe('');
    await click(s.find('sheet-proposal-2-accept').element);
    await click(s.find('sheet-proposal-1-accept').element);
    await flush();
    expect((s.find('sheet-customer-name').element as HTMLInputElement).value).toBe('Bodas Mar SL');
    expect(s.text('sheet-customer-details')).toContain('B12345678');
    expect((s.find('sheet-contact').element as HTMLInputElement).value).toBe('Marta Ríos');
    await s.find('sheet-row-1-description').setValue('Work');
    await s.find('sheet-row-1-price').setValue('40');
    s.answerBy({ [CREATE]: [200, { ...QUOTE, id: 'q9', status: 'draft' }] });
    await click(s.find('quote-sheet-save').element);
    await flush();
    expect(s.sent().find((sent) => sent.path === CREATE)?.body).toMatchObject({ customer_id: 'c1', customer_name: 'Bodas Mar SL', customer_contact: 'Marta Ríos' });
    expect(s.sent().filter((sent) => sent.method !== 'GET').map((sent) => sent.path)).toEqual([CREATE]);
  });

  it('its payment terms are the business’s, as «+» fills them', async () => {
    const s = await setup();
    expect(() => proposeOnPage({ blocks: [{ kind: 'payment' }] })).toThrowError('the business has no payment details');
    await s.result('invoice.issuer.get', { configured: true, payment_method: 'Bank transfer', payment_iban: '' });
    proposeOnPage({ blocks: [{ kind: 'payment' }] });
    await flush();
    expect(s.text('sheet-proposal-1-block-text')).toBe('Bank transfer');
  });

  it('a saved draft offers it too', async () => {
    await setup('q1');
    expect(offered()).toEqual(['invoice_sheet_propose']);
  });

  it('offers nothing to whoever only looks, on an answered quote, or before the sheet is painted', async () => {
    await setup(undefined, { session: LOOKER, templates: false });
    expect(offered()).toEqual([]);
    for (const status of ['accepted', 'rejected', 'invoiced'] as const) {
      forgetPageTools();
      await setup('q1', { quote: { ...QUOTE, status, customer_id: null, decided_at: '2026-11-25T09:30:00Z' } });
      expect(offered(), status).toEqual([]);
    }
    forgetPageTools();
    await setup(undefined, { templates: false });
    expect(offered()).toEqual([]);
  });
});
