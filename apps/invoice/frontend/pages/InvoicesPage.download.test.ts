// The invoices' list hands its table the query it reads with (BASE-F138, INVOICE-F24, REPORTS-F09): the table's
// «Download» (whose Excel is the accountant's) and the pieces of its toolbar («Analyze») read the whole list with the
// search, the filters and the order it has set, never the page on screen. Its PDF and CSV write each status as the list
// shows it: an overdue invoice is «Overdue» there too (INVOICE-F16).
import { downloadList, listQueryOf, provideListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';

import { ACCOUNTANT } from '../__tests__/mount-invoice';
import { row } from '../__tests__/invoice-row';
import { PAGE, setup } from '../__tests__/invoices-page';

describe('InvoicesPage: the query of the list', () => {
  it('is the invoices with the search, the filters and the order the list has set, never its page', async () => {
    const s = await setup({ session: ACCOUNTANT });
    await s.show(PAGE);
    await s.filter({ issue_date_from: '2026-10-01', issue_date_to: '2026-10-31' });
    await s.emit('update:search', ' pérez ');
    expect(listQueryOf(s.wrapper)).toEqual({
      operation: 'invoice.invoice.list',
      params: { issue_date_from: '2026-10-01', issue_date_to: '2026-10-31', search: 'pérez', sort: 'issued_at', dir: 'desc' },
    });
  });
});

describe('InvoicesPage: «Download»', () => {
  it('writes the status the list paints, from the one field of the row the screen paints it from', async () => {
    const exportList = vi.fn(async () => undefined);
    const s = await setup({ provide: provideListTools({ exportList }) });
    await s.show({ ...PAGE, rows: [row('FACT-2026-000003', { due_date: '2026-11-13', overdue: true }), ...PAGE.rows] });
    const request = await downloadList(s.wrapper, 'csv');
    expect(request.columns.find((column) => column.label === 'Status')).toEqual({
      key: 'shown_status',
      label: 'Status',
      options: { issued: 'Issued', pending: 'Still to collect', overdue: 'Overdue', paid: 'Paid', cancelled: 'Cancelled' },
    });
    expect(s.wrapper.findAll('[data-testid="invoice-list-status"]').map((pill) => pill.text())).toEqual(['Overdue', 'Issued', 'Paid', 'Issued']);
  });
});
