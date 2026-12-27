// A manual invoice's sheet and the assistant (INVOICE-F40): whoever issues invoices finds the page offering the assistant
// its tool; what it proposes waits out of the total until accepted, and «Issue invoice» takes what was accepted, also on
// the invoice of a quote, where a proposed row invoices none of the quote's items; whoever cannot issue finds nothing.
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ACCEPTED, readySheet, setupQuoteSheet, setupSheet } from '../__tests__/invoice-sheet';
import { ACCOUNTANT, click, flush } from '../__tests__/mount-invoice';
import { carried, forgetPageTools, offered, proposeOnPage } from '../__tests__/page-tools';
import { plain } from '../lib/format';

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

  it('the next turn hears what the person accepted and undid on the sheet, and that nothing waits any more', async () => {
    const s = await readySheet();
    proposeOnPage({ rows: [{ description: 'Paint', price: 45 }] });
    await flush();
    await click(s.find('sheet-proposal-1-accept').element);
    proposeOnPage({ rows: [{ kind: 'note', description: 'No tips' }] });
    await flush();
    await click(s.find('sheet-proposal-2-undo').element);
    await flush();
    const [tool] = carried();
    expect([tool.name, s.find('sheet-proposal-2').exists()]).toEqual(['invoice_sheet_propose', false]);
    expect(plain(tool.description)).toContain(
      'Waiting: nothing. Accepted, now part of the document: row «Paint». Undone, taken off the sheet: note «No tips». Its total is €175.45 now.',
    );
  });

  it('has no payment terms block nor customer to propose: an invoice says its payment and its recipient in its head', async () => {
    const s = await setupSheet();
    expect(() => proposeOnPage({ blocks: [{ kind: 'payment' }] })).toThrowError('An invoice says how it is paid in its head');
    expect(() => proposeOnPage({ customer: { name: 'Bodas Mar SL' } })).toThrowError('only a quote’s customer can be proposed');
    expect(s.sent().filter((sent) => sent.path.startsWith('/api/customer/'))).toEqual([]);
  });

  it('on the invoice of a quote proposes rows as on a blank one, and an accepted one invoices none of the quote’s items', async () => {
    const s = await setupQuoteSheet();
    proposeOnPage({ rows: [{ description: 'Extra visit', price: 45 }] });
    await flush();
    await click(s.find('sheet-proposal-1-accept').element);
    await flush();
    const body = (await s.issue([200, { ...ACCEPTED, status: 'invoiced', invoices: [{ id: 'i9', number: 'FACT-2026-000009', can_open: true }] }])) as {
      lines: { description: string; quote_position?: number }[];
    };
    expect(body.lines.map(({ description, quote_position }) => [description, quote_position])).toEqual([
      ['Hours of work', 1],
      ['Extra visit', undefined],
    ]);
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
