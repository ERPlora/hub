// «Analyze» of Sales: a new report with the sales and the filters the list has set (its period included), for whoever
// may ask for reports while Reports is on.
import { describe, expect, it } from 'vitest';

import { MANAGER } from '../__tests__/mount-sale';
import { fixedClockEachTest, PAGE, setup, TODAY } from '../__tests__/sales-page';
import { analyze, withReports, withReportsOff } from '../../../../base/frontend/__tests__/analyze';
import { accessibleName, flush } from '../../../../base/frontend/__tests__/mount-base';

fixedClockEachTest();

describe('SalesPage: «Analyze»', () => {
  const button = (s: Awaited<ReturnType<typeof setup>>) => s.wrapper.find('[data-testid="sales-analyze"]');

  it('is in the toolbar with Reports on and the permission to ask for reports, and not otherwise', async () => {
    expect(accessibleName(button(await setup({ session: withReports(MANAGER) })).element)).toBe('Analyze');
    expect(button(await setup({ session: withReportsOff(MANAGER) })).exists()).toBe(false);
    expect(button(await setup({ session: MANAGER })).exists()).toBe(false);
  });

  it('opens a new report with the sales of the period, their filters and their search, without the sort or the page', async () => {
    const s = await setup({ session: withReports(MANAGER) });
    await s.show({ ...PAGE, total: 120 });
    await s.find('sales-table-page-next').trigger('click');
    await flush();
    await s.filter({ status: 'voided', payment_method_name: 'Cash', total_min: '10', total_max: '12,5' });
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
