// «Analyze» of Invoices: a new report with the invoices and the filters the list has set, for whoever may ask for
// reports while Reports is on.
import { describe, expect, it } from 'vitest';

import { EMPLOYEE, OWNER } from '../__tests__/mount-invoice';
import { PAGE, setup } from '../__tests__/invoices-page';
import { analyze, withReports, withReportsOff } from '../../../../base/frontend/__tests__/analyze';
import { accessibleName } from '../../../../base/frontend/__tests__/mount-base';

describe('InvoicesPage: «Analyze»', () => {
  const button = (s: Awaited<ReturnType<typeof setup>>) => s.wrapper.find('[data-testid="invoice-analyze"]');

  it('is in the toolbar with Reports on and the permission to ask for reports, export or not', async () => {
    expect(accessibleName(button(await setup({ session: withReports(OWNER) })).element)).toBe('Analyze');
    const employee = await setup({ session: withReports(EMPLOYEE) });
    expect(button(employee).exists()).toBe(true);
    expect(employee.wrapper.find('[data-testid="invoice-export"]').exists()).toBe(false);
  });

  it('is not there with Reports off or without the permission', async () => {
    expect(button(await setup({ session: withReportsOff(OWNER) })).exists()).toBe(false);
    expect(button(await setup({ session: OWNER })).exists()).toBe(false);
  });

  it('opens a new report with the invoices, their filters and their search, without the sort or the page', async () => {
    const s = await setup({ session: withReports(OWNER) });
    await s.show(PAGE);
    await s.filter({ issue_date_from: '2026-10-01', issue_date_to: '2026-10-31', status: 'paid' });
    await s.emit('update:search', ' pérez ');
    expect(await analyze(s, 'invoice-analyze')).toEqual({
      sources: [{ key: 'invoices', params: { issue_date_from: '2026-10-01', issue_date_to: '2026-10-31', status: 'paid', search: 'pérez' } }],
      path: '/reports/reports/r-1',
    });
  });
});
