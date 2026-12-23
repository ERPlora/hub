// The period of the commissions (STAFF-F21 step 3) is in the address, with the days of «Custom»: a reload, Back or a
// link opens the report on the period it was left on.
import { expect, it } from 'vitest';

import { pick as pickIn, picked } from '../../../../base/frontend/__tests__/date-time-fields';
import { flush, mountStaff } from '../__tests__/mount-staff';
import type { CommissionReportOut } from '../operations/commissions';
import CommissionsPage from './CommissionsPage.vue';

const OP = 'staff.commission.report';
const REPORT: CommissionReportOut = { date_from: '2026-08-17', date_to: '2026-08-19', sales_available: true, rows: [], total_sold: 0, total_commission: 0 };

async function setup(path = '/staff/commissions') {
  const m = await mountStaff(CommissionsPage, { path });
  await m.live();
  async function pick(value: string): Promise<void> {
    m.find('staff-commissions-period').element.dispatchEvent(new CustomEvent('ionChange', { detail: { value }, bubbles: true }));
    await flush();
    await m.reopen();
  }
  return { ...m, pick, query: () => m.router.currentRoute.value.query, report: () => m.params(OP) };
}

it('the period goes to the address, and «Today» leaves it clean', async () => {
  const s = await setup();
  await s.pick('this_week');
  expect(s.query()).toEqual({ period: 'this_week' });
  await s.pick('today');
  expect(s.query()).toEqual({});
});

it('«Custom» goes with its days, those on screen to begin with; a day changed changes there, and a fixed period takes them away', async () => {
  const s = await setup();
  await s.result(OP, REPORT);
  await s.pick('custom');
  expect(s.query()).toEqual({ period: 'custom', date_from: '2026-08-17', date_to: '2026-08-19' });
  await pickIn(s.find('staff-commissions-from').element, '2026-08-01');
  expect(s.query()).toEqual({ period: 'custom', date_from: '2026-08-01', date_to: '2026-08-19' });
  await s.pick('this_month');
  expect(s.query()).toEqual({ period: 'this_month' });
});

it('a reload or a link opens the report on its period and its days', async () => {
  const s = await setup('/staff/commissions?period=custom&date_from=2026-08-01&date_to=2026-08-19');
  expect((s.find('staff-commissions-period').element as HTMLElement & { value?: unknown }).value).toBe('custom');
  expect([picked(s.find('staff-commissions-from').element), picked(s.find('staff-commissions-to').element)]).toEqual(['2026-08-01', '2026-08-19']);
  expect(s.report()).toEqual([{ date_from: '2026-08-01', date_to: '2026-08-19' }]);
  const yesterday = await setup('/staff/commissions?period=yesterday');
  expect(yesterday.report()).toEqual([{ period: 'yesterday' }]);
});
