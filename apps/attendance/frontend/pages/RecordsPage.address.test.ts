// The month and the person of the working days (ATTENDANCE-F07) are in the address beside the table's search and
// filters: a reload, Back or a link opens the list as it was left, the person named.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { flush, type MountOptions, mountAttendance } from '../__tests__/mount-attendance';
import RecordsPage from './RecordsPage.vue';

const OP = 'attendance.record.list';
const SEPTEMBER = { date_from: '2026-09-01', date_to: '2026-09-30' };
const CARLOS = { id: 'm7', name: 'Carlos Gil', status: 'active' };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(new Date('2026-10-06T08:30:00Z'));
});
afterEach(() => vi.useRealTimers());

async function setup(path: string, options: MountOptions = {}) {
  const m = await mountAttendance(RecordsPage, { path, ...options });
  await m.live();
  await m.result('base.business.get', { timezone: 'Europe/Madrid' });
  await flush();
  const person = () => m.wrapper.findComponent({ name: 'Combo' });
  const month = (value: string) => m.find('attendance-records-month').element.dispatchEvent(new CustomEvent('ionChange', { detail: { value } }));
  return { ...m, person, month, query: () => m.router.currentRoute.value.query };
}

it('the month goes to the address beside the filters, and this month leaves it clean', async () => {
  const s = await setup('/attendance/records?status=needs_review');
  s.month('2026-09');
  await flush();
  expect(s.query()).toEqual({ status: 'needs_review', month: '2026-09' });
  s.month('2026-10');
  await flush();
  expect(s.query()).toEqual({ status: 'needs_review' });
});

it('the person picked goes to the address, and «All» takes them out', async () => {
  const s = await setup('/attendance/records');
  s.person().vm.$emit('update:modelValue', { id: 'm7', label: 'Carlos Gil' });
  await flush();
  expect(s.query()).toEqual({ person: 'm7' });
  expect(s.params(OP).at(-1)).toMatchObject({ member_id: 'm7' });
  s.person().vm.$emit('update:modelValue', null);
  await flush();
  expect(s.query()).toEqual({});
});

it('a reload or a link opens the list on its month and person, named as the filter names them', async () => {
  const s = await setup('/attendance/records?month=2026-09&person=m7', { answers: { '/api/attendance/people/detail': [200, CARLOS] } });
  expect((s.find('attendance-records-month').element as HTMLElement & { value?: unknown }).value).toBe('2026-09');
  expect(s.params(OP)).toEqual([{ ...SEPTEMBER, member_id: 'm7', sort: '-clock_in_at', limit: 50, offset: 0 }]);
  expect(s.sent().filter((call) => call.path === '/api/attendance/people/detail').map((call) => call.query)).toEqual([{ id: 'm7' }]);
  expect(s.person().props('modelValue')).toEqual({ id: 'm7', label: 'Carlos Gil' });
});

it('a person the address names who cannot be read leaves the list on everyone', async () => {
  const notFound = [404, { error: { code: 'not_found', message: 'Not found' } }] as const;
  const s = await setup('/attendance/records?person=nobody', { answers: { '/api/attendance/people/detail': [...notFound] } });
  await flush();
  expect(s.query()).toEqual({});
  expect(s.person().props('modelValue')).toBeNull();
  expect(s.params(OP).at(-1)).not.toHaveProperty('member_id');
});
