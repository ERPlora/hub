// The sales' list hands its table the query it reads with (BASE-F138, REPORTS-F09): the table's «Download» and the
// pieces of its toolbar («Analyze») read the whole list of the period with the search, the filters and the order it
// has set, never the page on screen.
import type { DataTableColumn, DataTableLookupFilter } from '@erplora/ui/components';
import { downloadList, listQueryOf, provideListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';

import { MANAGER } from '../__tests__/mount-sale';
import { filterFromSecondPage, fixedClockEachTest, setup, TODAY } from '../__tests__/sales-page';
import { filtersSaid } from '../../../../base/frontend/__tests__/list-download';
import { flush } from '../../../../base/frontend/__tests__/mount-base';

fixedClockEachTest();

describe('SalesPage: the query of the list', () => {
  it('is the sales of the period with the search, the filters and the order the list has set, never its page', async () => {
    const s = await setup({ session: MANAGER });
    await filterFromSecondPage(s);
    s.table().vm.$emit('update:search', ' 0007 ');
    await flush();
    expect(listQueryOf(s.wrapper)).toEqual({
      operation: 'sale.sale.list',
      params: {
        status: 'voided',
        payment_method_name: 'Cash',
        total_min: 1000,
        total_max: 1250,
        ...TODAY,
        search: '0007',
        sort: 'created_at',
        dir: 'desc',
      },
    });
  });

  it('a range of dates of the filters replaces the period', async () => {
    const s = await setup({ session: MANAGER });
    await s.filter({ date_from: '2026-10-01', date_to: '2026-10-07' });
    expect(listQueryOf(s.wrapper)?.params).toMatchObject({ date_from: '2026-10-01', date_to: '2026-10-07' });
  });

  it('says its days once, those of the period above the table or those of its filter', async () => {
    const s = await setup({ session: MANAGER, provide: provideListTools({ exportList: vi.fn(async () => undefined) }) });
    expect(filtersSaid(await downloadList(s.wrapper, 'pdf'))).toEqual(['Date: Oct 14, 2026']);
    await s.filter({ date_from: '2026-10-01', date_to: '2026-10-07' });
    expect(filtersSaid(await downloadList(s.wrapper, 'pdf'))).toEqual(['Date: Oct 1 – 7, 2026']);
  });

  it('names the payment it is filtered by with the method’s name, for the heading of a download and of a report', async () => {
    const s = await setup({ session: MANAGER });
    s.net.onApi(() => Response.json({ rows: [{ name: 'Cash', display_name: 'Efectivo' }], total: 1, limit: 20, offset: 0 }));
    const payment = () => s.prop<DataTableColumn[]>('columns').find((column) => column.key === 'payment_method_name');
    await (payment()?.filter as DataTableLookupFilter).load('efe');
    await s.filter({ payment_method_name: 'Cash' });
    expect((payment()?.filter as DataTableLookupFilter).selected).toEqual({ value: 'Cash', label: 'Efectivo' });
  });

  it('writes what was refunded and what is left to refund in columns of their own, which «Status» paints as «€5.00 left to refund» (hub#4939)', async () => {
    const s = await setup({ session: MANAGER, provide: provideListTools({ exportList: vi.fn(async () => undefined) }) });
    const request = await downloadList(s.wrapper, 'xlsx');
    expect(request.columns.map((column) => [column.key, column.label]).slice(-4)).toEqual([
      ['status', 'Status'],
      ['total', 'Total'],
      ['refunded_total', 'Refunded'],
      ['refundable_total', 'Left to refund'],
    ]);
  });

  it('names the payment a link or a reload brings, which nobody searched for', async () => {
    const s = await setup({ session: MANAGER, provide: provideListTools({ exportList: vi.fn(async () => undefined) }) });
    s.net.onApi(() => Response.json({ rows: [{ name: 'Cash', display_name: 'Efectivo' }], total: 1, limit: 20, offset: 0 }));
    await s.filter({ payment_method_name: 'Cash' });
    expect(filtersSaid(await downloadList(s.wrapper, 'pdf'))).toContain('Payment: Efectivo');
  });
});
