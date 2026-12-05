// «Analyze» of Sales: a new report with the sales and the filters the list has set (its period included), for whoever
// may ask for reports while Reports is on.
import { describe, expect, it } from 'vitest';

import { MANAGER } from '../__tests__/mount-sale';
import { filterFromSecondPage, fixedClockEachTest, setup, TODAY } from '../__tests__/sales-page';
import { analyze, analyzeOffered, ONLY_WITH_REPORTS, withReports } from '../../../../base/frontend/__tests__/analyze';
import { flush } from '../../../../base/frontend/__tests__/mount-base';

fixedClockEachTest();

describe('SalesPage: «Analyze»', () => {
  it('is in the toolbar with Reports on and the permission to ask for reports, and not otherwise', async () => {
    expect(await analyzeOffered((session) => setup({ session }), 'sales-analyze', MANAGER)).toEqual(ONLY_WITH_REPORTS);
  });

  it('opens a new report with the sales of the period, their filters and their search, without the sort or the page', async () => {
    const s = await setup({ session: withReports(MANAGER) });
    await filterFromSecondPage(s);
    s.table().vm.$emit('update:search', ' 0007 ');
    await flush();
    expect(await analyze(s, 'sales-analyze')).toEqual({
      sources: [
        {
          key: 'sales',
          params: { status: 'voided', payment_method_name: 'Cash', total_min: 1000, total_max: 1250, ...TODAY, search: '0007' },
        },
      ],
      path: '/reports/reports/r-1',
    });
  });
});
