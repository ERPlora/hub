// «Analyze» of Customers: a new report with the customers and the filters the list has set, for whoever may ask for
// reports while Reports is on.
import { describe, expect, it } from 'vitest';

import { PAGE, setup } from '../__tests__/customer-list';
import { OWNER, VIEWER } from '../__tests__/mount-customer';
import { analyze, analyzeOffered, ONLY_WITH_REPORTS, withReports } from '../../../../base/frontend/__tests__/analyze';

describe('CustomerListPage: «Analyze»', () => {
  it('is in the toolbar with Reports on and the permission to ask for reports, and not otherwise', async () => {
    expect(await analyzeOffered((session) => setup({ session }), 'customer-analyze', OWNER)).toEqual(ONLY_WITH_REPORTS);
  });

  it('is there for whoever may ask for reports, even without exporting', async () => {
    const viewer = await setup({ session: withReports(VIEWER) });
    expect(viewer.testid('customer-analyze').exists()).toBe(true);
    expect(viewer.testid('customer-export').exists()).toBe(false);
  });

  it('opens a new report with the customers, their filters and their search as the list shows them', async () => {
    const s = await setup({ session: withReports(OWNER) });
    await s.show(PAGE);
    await s.search('ana');
    await s.filter({ is_active: 'false', lifecycle_stage: 'vip', spent_to: '20' });
    expect(await analyze(s, 'customer-analyze')).toEqual({
      sources: [
        {
          key: 'customers',
          params: { search: 'ana', is_active: false, lifecycle_stage: 'vip', spent_max: 2000 },
          shown: ['Stage: VIP', 'Spent ≤ 20', 'Active: Not active', '“ana”'],
        },
      ],
      path: '/reports/reports/r-1',
    });
  });
});
