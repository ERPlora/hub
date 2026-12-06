// «Analyze» of Sales: a new report with the sales, the filters the list has set as it shows them and its period as the
// report's, for whoever may ask for reports while Reports is on.
import type { DataTableColumn, DataTableLookupFilter } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { MANAGER } from '../__tests__/mount-sale';
import { filterFromSecondPage, fixedClockEachTest, PAGE, setup } from '../__tests__/sales-page';
import { analyze, analyzeOffered, ONLY_WITH_REPORTS, withReports } from '../../../../base/frontend/__tests__/analyze';
import { flush } from '../../../../base/frontend/__tests__/mount-base';

fixedClockEachTest();

describe('SalesPage: «Analyze»', () => {
  it('is in the toolbar with Reports on and the permission to ask for reports, and not otherwise', async () => {
    expect(await analyzeOffered((session) => setup({ session }), 'sales-analyze', MANAGER)).toEqual(ONLY_WITH_REPORTS);
  });

  it('opens a new report on the period of the list, with its filters and its search as the list shows them', async () => {
    const s = await setup({ session: withReports(MANAGER) });
    s.net.onApi(() => Response.json({ rows: [{ name: 'Cash', display_name: 'Efectivo' }], total: 1, limit: 20, offset: 0 }));
    const payment = s.prop<DataTableColumn[]>('columns').find((column) => column.key === 'payment_method_name');
    await (payment?.filter as DataTableLookupFilter).load('efe');
    await filterFromSecondPage(s);
    s.table().vm.$emit('update:search', ' 0007 ');
    await flush();
    expect(await analyze(s, 'sales-analyze')).toEqual({
      sources: [
        {
          key: 'sales',
          params: { status: 'voided', payment_method_name: 'Cash', total_min: 1000, total_max: 1250, search: '0007' },
          shown: ['Payment: Efectivo', 'Status: Voided', 'Total: 10 – 12,5', '“0007”'],
        },
      ],
      period: 'today',
      path: '/reports/reports/r-1',
    });
  });

  it('opens it on the days of the list’s range of dates when they rule', async () => {
    const s = await setup({ session: withReports(MANAGER) });
    await s.show(PAGE);
    await s.filter({ date_from: '2026-10-01', date_to: '2026-10-07' });
    const asked = await analyze(s, 'sales-analyze');
    expect(asked).toMatchObject({ period: 'custom', period_from: '2026-10-01', period_to: '2026-10-07' });
    expect(asked.sources).toEqual([{ key: 'sales', params: {}, shown: [] }]);
  });
});
