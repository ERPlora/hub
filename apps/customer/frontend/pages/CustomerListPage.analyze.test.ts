// «Analyze» of Customers: a new report with the customers and the filters the list has set, for whoever may ask for
// reports while Reports is on.
import { describe, expect, it } from 'vitest';

import { PAGE, setup } from '../__tests__/customer-list';
import { OWNER, VIEWER } from '../__tests__/mount-customer';
import { analyze, withReports, withReportsOff } from '../../../../base/frontend/__tests__/analyze';
import { accessibleName } from '../../../../base/frontend/__tests__/mount-base';

describe('CustomerListPage: «Analyze»', () => {
  const button = (s: Awaited<ReturnType<typeof setup>>) => s.testid('customer-analyze');

  it('is in the toolbar with Reports on and the permission to ask for reports, export or not', async () => {
    expect(accessibleName(button(await setup({ session: withReports(OWNER) })).element)).toBe('Analyze');
    const viewer = await setup({ session: withReports(VIEWER) });
    expect(button(viewer).exists()).toBe(true);
    expect(viewer.testid('customer-export').exists()).toBe(false);
  });

  it('is not there with Reports off or without the permission', async () => {
    expect(button(await setup({ session: withReportsOff(OWNER) })).exists()).toBe(false);
    expect(button(await setup({ session: OWNER })).exists()).toBe(false);
  });

  it('opens a new report with the customers, their filters and their search, without the sort or the page', async () => {
    const s = await setup({ session: withReports(OWNER) });
    await s.show(PAGE);
    await s.search('ana');
    await s.filter({ is_active: 'false', lifecycle_stage: 'vip', spent_to: '20' });
    expect(await analyze(s, 'customer-analyze')).toEqual({
      sources: [{ key: 'customers', params: { search: 'ana', is_active: false, lifecycle_stage: 'vip', spent_max: 2000 } }],
      path: '/reports/reports/r-1',
    });
  });
});
