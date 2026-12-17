// Staff → Staff, Roles and Time off (STAFF-F02, F04, F08, F18): a person's record, a role and a time-off request open
// in their window over their list with an address of their own (`open=<id>&modal=record`, kept by the table): a reload
// or a link opens them again, also when they are not on the page of the list, read by their id. Closing them takes
// them out of the address. The window carries «Copy link» and fills a phone's screen; «New» and «+» are the usual
// sheet, empty and without an address.
import { DataTable, FormModal } from '@erplora/ui/components';
import { toastError } from '@erplora/ui/shell';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { EMPLOYEE, flush, MANAGER, type MountOptions, mountStaff, page } from '../__tests__/mount-staff';
import { member, role, timeOff } from '../__tests__/rows';
import MemberFormModal from '../components/MemberFormModal.vue';
import RoleFormModal from '../components/RoleFormModal.vue';
import TimeOffDetailModal from '../components/TimeOffDetailModal.vue';
import TimeOffFormModal from '../components/TimeOffFormModal.vue';
import MembersPage from './MembersPage.vue';
import RolesPage from './RolesPage.vue';
import TimeOffPage from './TimeOffPage.vue';

afterEach(() => {
  document.body.innerHTML = '';
});

/** A screen of the app with `rows` on its list, its table, its window and the reads of `detail` by id. */
async function opened(screen: Component, path: string, list: [string, unknown[]], window: Component, detail: string, options: MountOptions = {}) {
  const m = await mountStaff(screen, { path, ...options });
  await m.live();
  await m.result(list[0] as never, page(list[1]));
  await flush();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const modal = () => m.wrapper.findComponent(window);
  const said = (name: string) => (modal().exists() ? (modal().props() as Record<string, unknown>)[name] : undefined);
  const record = () => (table().props() as Record<string, unknown>).record;
  const reads = () => m.sent().filter((call) => call.path === detail).map((call) => call.query.id);
  async function act(target: 'table' | 'window', event: string, payload?: unknown): Promise<void> {
    (target === 'table' ? table() : modal()).vm.$emit(event, payload);
    await flush();
  }
  const form = () => modal().findComponent(FormModal);
  return { ...m, table, modal, said, record, reads, act, form };
}

describe('Roles: a role opens in its window at its own address', () => {
  const ROLES = [role('r1'), role('r2', { name: 'Barber', is_active: false, member_count: 0 })];
  const DETAIL = '/api/staff/roles/detail';
  const setup = (options: MountOptions = {}) => opened(RolesPage, '/staff/roles', ['staff.role.list', ROLES], RoleFormModal, DETAIL, options);
  const shown = (s: Awaited<ReturnType<typeof setup>>) => [s.record(), s.said('open'), s.said('role')];

  it('a tap on a row, also a retired role, opens «Edit · {name}» and names it to the table; closing it takes it out', async () => {
    const s = await setup();
    await s.act('table', 'rowClick', ROLES[1]);
    expect(shown(s)).toEqual(['r2', true, ROLES[1]]);
    expect(s.reads()).toEqual([]);
    await s.act('window', 'update:open', false);
    expect([s.record(), s.said('open')]).toEqual([null, false]);
  });

  it('a link to a role not on the page of the list reads it by its id and opens it', async () => {
    const receptionist = role('r9', { name: 'Receptionist' });
    const s = await setup({ path: '/staff/roles?open=r9&modal=record', answers: { [DETAIL]: [200, receptionist] } });
    expect(s.reads()).toEqual(['r9']);
    expect(shown(s)).toEqual(['r9', true, receptionist]);
  });

  it('who may not manage roles gets no window from a link, and nothing is read', async () => {
    const s = await setup({ session: EMPLOYEE, path: '/staff/roles?open=r1&modal=record' });
    expect([s.record(), s.said('open') ?? false, s.reads()]).toEqual([null, false, []]);
  });

  it('the window carries «Copy link» and fills a phone; «New» is the sheet without them and without an address', async () => {
    const s = await setup();
    await s.act('table', 'rowClick', ROLES[0]);
    expect([s.form().props('copyLink'), s.form().props('phoneLayout')]).toEqual([true, 'fullscreen']);
    await s.act('window', 'update:open', false);
    await s.act('table', 'add');
    expect([...shown(s), s.form().props('copyLink'), s.form().props('phoneLayout')]).toEqual([null, true, null, false, 'sheet']);
  });
});

describe('Staff: a person’s record opens in its window at its own address', () => {
  const MEMBERS = [member('m1'), member('m2', { first_name: 'Bea', last_name: 'Ruiz', full_name: 'Bea Ruiz' })];
  const DETAIL = '/api/staff/members/detail';
  const LUIS = { ...member('m9', { first_name: 'Luis', last_name: 'Gil', full_name: 'Luis Gil' }), specialties: '', bio: '', created_at: '' };
  const setup = (options: MountOptions = {}) =>
    opened(MembersPage, '/staff/members', ['staff.member.list', MEMBERS], MemberFormModal, DETAIL, options);
  const shown = (s: Awaited<ReturnType<typeof setup>>) => [s.record(), s.said('open'), (s.said('member') as { id: string } | null)?.id];

  it('a tap on a row, or its «Edit», opens «Edit · {name}» and names it to the table; closing it takes it out', async () => {
    const s = await setup();
    await s.act('table', 'rowClick', MEMBERS[1]);
    expect(shown(s)).toEqual(['m2', true, 'm2']);
    await s.act('window', 'update:open', false);
    expect([s.record(), s.said('open')]).toEqual([null, false]);
    await s.act('table', 'action', { actionId: 'edit', row: MEMBERS[0] });
    expect(shown(s)).toEqual(['m1', true, 'm1']);
  });

  it('a link to someone not on the page of the list reads them by their id and opens their record', async () => {
    const s = await setup({ path: '/staff/members?open=m9&modal=record', answers: { [DETAIL]: [200, LUIS] } });
    expect(s.reads()[0]).toBe('m9');
    expect(shown(s)).toEqual(['m9', true, 'm9']);
  });

  it('the link of someone who left says why, opens nothing and leaves the list', async () => {
    const gone = { error: { code: 'not_found', message: 'That staff member does not exist in this business.' } };
    const s = await setup({ path: '/staff/members?open=m9&modal=record', answers: { [DETAIL]: [404, gone] } });
    expect([s.record(), s.said('open')]).toEqual([null, false]);
    expect(vi.mocked(toastError)).toHaveBeenCalledWith('That staff member does not exist in this business.');
  });

  it('who may not edit records gets no window from a link, and nothing is read', async () => {
    const s = await setup({ session: EMPLOYEE, path: '/staff/members?open=m1&modal=record' });
    expect([s.record(), s.said('open') ?? false, s.reads()]).toEqual([null, false, []]);
  });

  it('the window carries «Copy link» and fills a phone; «New» is the sheet without them and without an address', async () => {
    const s = await setup();
    await s.act('table', 'rowClick', MEMBERS[0]);
    expect([s.form().props('copyLink'), s.form().props('phoneLayout')]).toEqual([true, 'fullscreen']);
    await s.act('window', 'update:open', false);
    await s.act('table', 'add');
    expect([s.record(), s.said('open'), s.said('member'), s.form().props('copyLink'), s.form().props('phoneLayout')]).toEqual([
      null,
      true,
      null,
      false,
      'sheet',
    ]);
  });
});

describe('Time off: a request opens in its window at its own address', () => {
  const REQUESTS = [timeOff('t1'), timeOff('t2', { member_id: 'm2', member_name: 'Bea Ruiz', status: 'approved' })];
  const DETAIL = '/api/staff/time_off/detail';
  const BEAS = { ...timeOff('t9', { member_id: 'm2', member_name: 'Bea Ruiz' }), reason: 'Wedding', notes: '', approved_by_name: null, created_at: '' };
  const GONE = { error: { code: 'not_found', message: 'That time-off request does not exist in this business.' } };
  const setup = (options: MountOptions = {}) =>
    opened(TimeOffPage, '/staff/time-off', ['staff.time_off.list', REQUESTS], TimeOffDetailModal, DETAIL, { session: MANAGER, ...options });
  const shown = (s: Awaited<ReturnType<typeof setup>>) => [s.record(), s.said('open'), s.said('timeOffId')];

  it('a tap on a row opens the request and names it to the table, without asking for it again; closing it takes it out', async () => {
    const s = await setup();
    await s.act('table', 'rowClick', REQUESTS[1]);
    expect(shown(s)).toEqual(['t2', true, 't2']);
    expect(s.reads()).toEqual([]);
    await s.act('window', 'update:open', false);
    expect([s.record(), s.said('open')]).toEqual([null, false]);
  });

  it('a link to a request not on the page of the list reads it by its id and opens it', async () => {
    const s = await setup({ path: '/staff/time-off?open=t9&modal=record', answers: { [DETAIL]: [200, BEAS] } });
    expect(s.reads()).toEqual(['t9']);
    expect(shown(s)).toEqual(['t9', true, 't9']);
  });

  it('an employee’s link opens her own request, which the server gives her, and not someone else’s on the list', async () => {
    const own = await setup({ session: EMPLOYEE, path: '/staff/time-off?open=t9&modal=record', answers: { [DETAIL]: [200, BEAS] } });
    expect(shown(own)).toEqual(['t9', true, 't9']);
    const theirs = await setup({ session: EMPLOYEE, answers: { [DETAIL]: [404, GONE] } });
    await theirs.router.push('/staff/time-off?open=t1&modal=record');
    await flush();
    expect([theirs.reads(), theirs.record(), theirs.said('open') ?? false]).toEqual([['t1'], null, false]);
    expect(vi.mocked(toastError)).toHaveBeenCalledWith('That time-off request does not exist in this business.');
  });

  it('the window carries «Copy link» and fills a phone; «+» opens the form, without an address', async () => {
    const s = await setup();
    await s.act('table', 'rowClick', REQUESTS[0]);
    expect([s.form().props('copyLink'), s.form().props('phoneLayout')]).toEqual([true, 'fullscreen']);
    await s.act('window', 'update:open', false);
    await s.act('table', 'add');
    expect([s.record(), s.wrapper.findComponent(TimeOffFormModal).props('open')]).toEqual([null, true]);
  });
});
