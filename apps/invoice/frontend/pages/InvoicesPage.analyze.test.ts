// «Analyze» of Invoices: a new report with the invoices and the filters the list has set, for whoever may ask for
// reports while Reports is on.
import { describe, expect, it } from 'vitest';

import { EMPLOYEE, OWNER } from '../__tests__/mount-invoice';
import { PAGE, setup } from '../__tests__/invoices-page';
import { analyze, analyzeOffered, ONLY_WITH_REPORTS, withReports } from '../../../../base/frontend/__tests__/analyze';

describe('InvoicesPage: «Analyze»', () => {
  it('is in the toolbar with Reports on and the permission to ask for reports, and not otherwise', async () => {
    expect(await analyzeOffered((session) => setup({ session }), 'invoice-analyze', OWNER)).toEqual(ONLY_WITH_REPORTS);
  });

  it('is there for an employee who may ask for reports but not export', async () => {
    const employee = await setup({ session: withReports(EMPLOYEE) });
    expect(employee.wrapper.find('[data-testid="invoice-analyze"]').exists()).toBe(true);
    expect(employee.wrapper.find('[data-testid="invoice-export"]').exists()).toBe(false);
  });

  it('opens a new report on the list’s days, with the invoices’ filters and search as the list shows them', async () => {
    const s = await setup({ session: withReports(OWNER) });
    await s.show(PAGE);
    await s.filter({ issue_date_from: '2026-10-01', issue_date_to: '2026-10-31', status: 'paid' });
    await s.emit('update:search', ' pérez ');
    expect(await analyze(s, 'invoice-analyze')).toEqual({
      sources: [{ key: 'invoices', params: { status: 'paid', search: 'pérez' }, shown: ['Status: Paid', '“pérez”'] }],
      period: 'custom',
      period_from: '2026-10-01',
      period_to: '2026-10-31',
      path: '/reports/reports/r-1',
    });
  });

  it('opens it on the whole time while the list has no days set, as the list shows every invoice', async () => {
    const s = await setup({ session: withReports(OWNER) });
    await s.show(PAGE);
    expect(await analyze(s, 'invoice-analyze')).toMatchObject({ period: '' });
  });
});
