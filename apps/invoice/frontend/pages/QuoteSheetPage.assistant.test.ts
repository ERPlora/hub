// The quote's sheet and the assistant (INVOICE-F40): while it can be written, the page offers the assistant its tool; what
// the assistant proposes waits on the sheet out of the total until accepted or undone, proposing sends nothing, and
// «Save» keeps what was accepted. Whoever only looks, an answered quote and a sheet not yet painted offer nothing.
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { business, click, flush, type MountOptions, mountInvoice, OWNER } from '../__tests__/mount-invoice';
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
    await s.find('sheet-customer-name').setValue('Bodas Mar');
    await s.find('sheet-row-1-description').setValue('Work');
    await s.find('sheet-row-1-price').setValue('40');
    proposeOnPage({ rows: [{ description: 'Paint', price: 45 }] });
    proposeOnPage({ rows: [{ description: 'Gloss', price: 10 }], blocks: [{ title: 'Terms', body: 'Half now' }] });
    await flush();
    await click(s.find('sheet-proposal-1-accept').element);
    s.answerBy({ [CREATE]: [200, { ...QUOTE, id: 'q9', status: 'draft' }] });
    await click(s.find('quote-sheet-save').element);
    await flush();
    const body = s.sent().find((sent) => sent.path === CREATE)?.body as { lines: { description: string }[]; blocks: unknown[] };
    expect(body.lines.map((line) => line.description)).toEqual(['Work', 'Paint']);
    expect(body.blocks).toEqual([]);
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
