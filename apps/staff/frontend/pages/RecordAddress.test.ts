// Staff → Staff, Roles, Time off and Schedules (STAFF-F02, F04, F08, F14, F18): a person's record, a role, a time-off
// request and a person's schedule open in their window over their list with an address of their own
// (`open=<id>&modal=record`, kept by the table): a reload or a link opens them again, also when they are not on the page
// of the list, read by their id. Closing them takes them out of the address. The window carries «Copy link» and fills a
// phone's screen; «New» is the usual sheet, empty and without an address, and the «+» of Time off opens its own form,
// without one either.
import { DataTable } from '@erplora/ui/components';
import { toastError } from '@erplora/ui/shell';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { EMPLOYEE, flush, MANAGER, type MountOptions, mountStaff, page } from '../__tests__/mount-staff';
import { member, role, schedule, timeOff } from '../__tests__/rows';
import MemberFormModal from '../components/MemberFormModal.vue';
import RoleFormModal from '../components/RoleFormModal.vue';
import ScheduleFormModal from '../components/ScheduleFormModal.vue';
import TimeOffDetailModal from '../components/TimeOffDetailModal.vue';
import TimeOffFormModal from '../components/TimeOffFormModal.vue';
import MembersPage from './MembersPage.vue';
import RolesPage from './RolesPage.vue';
import SchedulesPage from './SchedulesPage.vue';
import TimeOffPage from './TimeOffPage.vue';
import { itOpensItsRecordAtItsAddress } from '../../../../frontend/testing/record-window';

afterEach(() => {
  document.body.innerHTML = '';
});

const MEMBERS = [member('m1'), member('m2', { first_name: 'Bea', last_name: 'Ruiz', full_name: 'Bea Ruiz' })];
const ROLES = [role('r1'), role('r2', { name: 'Barber', is_active: false, member_count: 0 })];
const REQUESTS = [timeOff('t1'), timeOff('t2', { member_id: 'm2', member_name: 'Bea Ruiz', status: 'approved' })];
const BEAS = { ...timeOff('t9', { member_id: 'm2', member_name: 'Bea Ruiz' }), reason: 'Wedding', notes: '', approved_by_name: null, created_at: '' };
const SCHEDULES = [schedule('s1'), schedule('s2', { name: 'Summer', is_default: false })];

/** Schedules at a link with its member, Ana (read by her id), and her schedules on the list. */
async function schedules(options: MountOptions = {}) {
  const m = await mountStaff(SchedulesPage, {
    path: '/staff/schedules?member=m1',
    session: MANAGER,
    ...options,
    answers: { '/api/staff/members/detail': [200, member('m1')], ...options.answers },
  });
  await m.live();
  await m.result('staff.member.list', page([member('m1')], 1, 1));
  await flush();
  await m.result('staff.schedule.list', page([...SCHEDULES], SCHEDULES.length, 100));
  return m;
}

/** `screen` at `path` with `rows` on the first page of its list `op`, for `session` unless the test says another. */
function mounting(screen: Component, path: string, op: string, rows: readonly unknown[], session = MANAGER) {
  return async (options: MountOptions = {}) => {
    const m = await mountStaff(screen, { path, session, ...options });
    await m.live();
    await m.result(op as never, page([...rows]));
    await flush();
    return m;
  };
}

const SCREENS = [
  {
    name: 'Staff',
    mount: mounting(MembersPage, '/staff/members', 'staff.member.list', MEMBERS),
    rows: MEMBERS,
    elsewhere: member('m9', { first_name: 'Luis', last_name: 'Gil', full_name: 'Luis Gil' }),
    detail: '/api/staff/members/detail',
    link: (id: string) => `/staff/members?open=${id}&modal=record`,
    window: MemberFormModal,
    prop: 'member',
    reader: EMPLOYEE,
    // «Edit · {name}» reads the whole record (the row shows it in part) as it opens.
    windowReads: true,
  },
  {
    name: 'Roles',
    mount: mounting(RolesPage, '/staff/roles', 'staff.role.list', ROLES),
    rows: ROLES,
    elsewhere: role('r9', { name: 'Receptionist' }),
    detail: '/api/staff/roles/detail',
    link: (id: string) => `/staff/roles?open=${id}&modal=record`,
    window: RoleFormModal,
    prop: 'role',
    reader: EMPLOYEE,
    edit: null,
  },
  {
    name: 'Time off',
    mount: mounting(TimeOffPage, '/staff/time-off', 'staff.time_off.list', REQUESTS),
    rows: REQUESTS,
    elsewhere: BEAS,
    detail: '/api/staff/time_off/detail',
    link: (id: string) => `/staff/time-off?open=${id}&modal=record`,
    window: TimeOffDetailModal,
    prop: 'timeOffId',
    holds: (row: { id: string }) => row.id,
    edit: null,
    create: null,
  },
  {
    name: 'Schedules',
    mount: schedules,
    rows: SCHEDULES,
    elsewhere: { ...schedule('s9', { name: 'Winter', is_default: false }), label: 'Ana López · Winter' },
    detail: '/api/staff/schedules/detail',
    link: (id: string) => `/staff/schedules?member=m1&open=${id}&modal=record`,
    window: ScheduleFormModal,
    prop: 'schedule',
    reader: EMPLOYEE,
  },
];

describe.each(SCREENS)('$name: the record open in its window has its own address', (screen) => {
  itOpensItsRecordAtItsAddress<{ id: string }>(screen);
});

/** The screen's window and what its table keeps in the address. */
function looking(m: Awaited<ReturnType<ReturnType<typeof mounting>>>, window: Component) {
  return {
    record: () => (m.wrapper.findComponent(DataTable as unknown as Component).props() as Record<string, unknown>).record,
    open: () => (m.wrapper.findComponent(window).exists() ? (m.wrapper.findComponent(window).props() as Record<string, unknown>).open : false),
    reads: (path: string) => m.sent().filter((call) => call.path === path).map((call) => call.query.id),
  };
}

describe('Staff: the link of someone who left', () => {
  it('says why, opens nothing and leaves the list', async () => {
    const gone = { error: { code: 'not_found', message: 'That staff member does not exist in this business.' } };
    const m = await mounting(MembersPage, '/staff/members', 'staff.member.list', MEMBERS)({
      path: '/staff/members?open=m9&modal=record',
      answers: { '/api/staff/members/detail': [404, gone] },
    });
    const s = looking(m, MemberFormModal);
    expect([s.record(), s.open()]).toEqual([null, false]);
    expect(vi.mocked(toastError)).toHaveBeenCalledWith('That staff member does not exist in this business.');
  });
});

describe('Time off: whoever reads only their own requests', () => {
  const DETAIL = '/api/staff/time_off/detail';
  const GONE = { error: { code: 'not_found', message: 'That time-off request does not exist in this business.' } };
  const setup = mounting(TimeOffPage, '/staff/time-off', 'staff.time_off.list', REQUESTS, EMPLOYEE);

  it('opens her own from its link, which the server gives her', async () => {
    const m = await setup({ path: '/staff/time-off?open=t9&modal=record', answers: { [DETAIL]: [200, BEAS] } });
    const s = looking(m, TimeOffDetailModal);
    expect([s.record(), s.open(), m.wrapper.findComponent(TimeOffDetailModal).props('timeOffId')]).toEqual(['t9', true, 't9']);
  });

  it('asks the server for one of the list that is not hers, which says why, and opens nothing', async () => {
    const m = await setup({ answers: { [DETAIL]: [404, GONE] } });
    await m.router.push('/staff/time-off?open=t1&modal=record');
    await flush();
    const s = looking(m, TimeOffDetailModal);
    expect([s.reads(DETAIL), s.record(), s.open()]).toEqual([['t1'], null, false]);
    expect(vi.mocked(toastError)).toHaveBeenCalledWith('That time-off request does not exist in this business.');
  });

  it('«+» opens her request form, without an address', async () => {
    const m = await setup();
    m.wrapper.findComponent(DataTable as unknown as Component).vm.$emit('add');
    await flush();
    expect([looking(m, TimeOffDetailModal).record(), m.wrapper.findComponent(TimeOffFormModal).props('open')]).toEqual([null, true]);
  });
});
