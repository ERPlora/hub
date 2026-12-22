// The period of the sales (SALE-F28 step 1) is in the address beside the table's search and filters: a reload, Back or
// a link opens the list on the period it was left on.
import { expect, it } from 'vitest';

import { fixedClockEachTest, setup } from '../__tests__/sales-page';

fixedClockEachTest();

const WEEK = { date_from: '2026-10-08', date_to: '2026-10-14' };
const shown = (s: Awaited<ReturnType<typeof setup>>) => (s.find('sales-range').element as HTMLElement & { value?: unknown }).value;

it('a period goes to the address beside the filters, and «Today» leaves it clean', async () => {
  const s = await setup({ path: '/sale/sales?status=voided' });
  await s.period('week');
  expect(s.router.currentRoute.value.query).toEqual({ status: 'voided', period: 'week' });
  await s.period('today');
  expect(s.router.currentRoute.value.query).toEqual({ status: 'voided' });
});

it('a reload or a link opens the list on its period', async () => {
  const s = await setup({ path: '/sale/sales?period=week&status=voided' });
  expect(shown(s)).toBe('week');
  expect(s.list()).toEqual([{ status: 'voided', ...WEEK, sort: 'created_at', dir: 'desc', limit: 50, offset: 0 }]);
});

it('a period takes the date range it replaces out of the address, and the table lets it go', async () => {
  const s = await setup();
  await s.filter({ status: 'voided', date_from: '2026-10-01', date_to: '2026-10-05' });
  expect(Object.keys(s.router.currentRoute.value.query).sort()).toEqual(['date_from', 'date_to', 'status']);
  await s.period('week');
  expect(s.router.currentRoute.value.query).toEqual({ status: 'voided', period: 'week' });
  expect(s.prop('filters')).toEqual({ status: 'voided' });
  expect(s.list()[0]).toMatchObject({ status: 'voided', ...WEEK });
});
