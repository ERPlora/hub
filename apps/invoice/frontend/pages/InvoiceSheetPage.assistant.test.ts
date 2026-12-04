// A manual invoice's sheet and the assistant (INVOICE-F40): whoever issues invoices finds the page offering the assistant
// its tool; what it proposes waits out of the total until accepted, and «Issue invoice» takes what was accepted. On the
// invoice of an accepted quote, whose rows are the quote's, it proposes blocks only; whoever cannot issue finds nothing.
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readySheet, setupQuoteSheet, setupSheet } from '../__tests__/invoice-sheet';
import { ACCOUNTANT, click, flush } from '../__tests__/mount-invoice';
import { forgetPageTools, offered, proposeOnPage } from '../__tests__/page-tools';

vi.mock('@erplora/ui/components', async (importOriginal) => (await import('../__tests__/page-tools')).componentsCatchingPageTools(importOriginal));

beforeEach(forgetPageTools);


describe('InvoiceSheetPage and the assistant', () => {
  it('offers its tool; what it proposes waits out of the total, «Issue invoice» takes only what was accepted, and once issued it offers nothing', async () => {
    const s = await readySheet();
    expect(offered()).toEqual(['invoice_sheet_propose']);
    proposeOnPage({ rows: [{ description: 'Paint', price: 45 }] });
    proposeOnPage({ rows: [{ description: 'Gloss', price: 10 }] });
    await flush();
    expect(s.text('sheet-totals-total')).toMatch(/€121\.00$/);
    await click(s.find('sheet-proposal-1-accept').element);
    await flush();
    expect(s.text('sheet-totals-total')).toMatch(/€175\.45$/);
    expect(s.issuedBodies()).toEqual([]);
    await s.issue();
    expect((s.issuedBodies()[0].lines as { description: string }[]).map((line) => line.description)).toEqual(['Course', 'Paint']);
    expect(offered()).toEqual([]);
  });

  it('has no payment terms block nor customer to propose: an invoice says its payment and its recipient in its head', async () => {
    const s = await setupSheet();
    expect(() => proposeOnPage({ blocks: [{ kind: 'payment' }] })).toThrowError('An invoice says how it is paid in its head');
    expect(() => proposeOnPage({ customer: { name: 'Bodas Mar SL' } })).toThrowError('only a quote’s customer can be proposed');
    expect(s.sent().filter((sent) => sent.path.startsWith('/api/customer/'))).toEqual([]);
  });

  it('on the invoice of an accepted quote proposes blocks and no rows', async () => {
    const s = await setupQuoteSheet();
    expect(() => proposeOnPage({ rows: [{ kind: 'note', description: 'Keys' }] })).toThrowError('rows of this invoice are the quote’s');
    proposeOnPage({ blocks: [{ title: 'Thanks', body: 'For your trust' }] });
    await flush();
    expect(s.text('sheet-proposal-1-block-text')).toBe('For your trust');
  });

  it('offers nothing before the sheet is painted', async () => {
    await setupQuoteSheet({ quote: false });
    expect(offered()).toEqual([]);
  });

  it('offers nothing to whoever cannot issue invoices', async () => {
    await setupSheet({ session: ACCOUNTANT });
    expect(offered()).toEqual([]);
  });
});
