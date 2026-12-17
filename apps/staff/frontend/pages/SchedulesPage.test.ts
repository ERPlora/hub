// Staff → Schedules (WORKBOOK «Pantallas · Horarios»): the Member picker (searched on the server: a
// business may have more than 100) above the schedules of the chosen member — the first one by name to
// begin with. The member chosen goes in the address (`?member=<id>`), so a reload or a link shows theirs. With no
// member at all there is nobody to schedule: only «No staff members yet» and «Add staff member», which opens Staff.
import { Combo, type ComboOption, DataTable } from '@erplora/ui/components';
import { AppPage, toastError } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { click, flush, type MountOptions, mountStaff, page, settle } from '../__tests__/mount-staff';
import { member, schedule } from '../__tests__/rows';
import MemberSchedules from '../components/MemberSchedules.vue';
import SchedulesPage from './SchedulesPage.vue';
import { listFillProblems } from '../../../../frontend/testing/list-fill';

const FIRST = { rows: [{ id: 'm1', full_name: 'Ana López' }], total: 2, limit: 1, offset: 0 };

async function setup(options: MountOptions = {}) {
  const m = await mountStaff(SchedulesPage, {
    path: '/staff/schedules',
    answers: { '/api/staff/members': [200, page([{ id: 'm1', full_name: 'Ana López' }, { id: 'm2', full_name: 'Bea Ruiz' }])] },
    ...options,
  });
  await m.live();
  return m;
}

describe('SchedulesPage', () => {
  it('follows the first member by name, to know whether there is anyone and whom to show first', async () => {
    const s = await setup();
    expect(s.params('staff.member.list')).toEqual([{ sort: 'name', limit: 1 }]);
    expect(s.find('staff-schedules-members-loading').exists()).toBe(true);
    await s.result('staff.member.list', FIRST);
    const picker = s.find('staff-schedules-member').element as HTMLElement & { value?: unknown; label?: string };
    expect([picker.label, picker.value]).toEqual(['Member', 'Ana López']);
    expect(s.wrapper.findComponent(Combo).props('clearable')).toBe(false);
    expect(s.wrapper.findComponent(MemberSchedules).props('memberId')).toBe('m1');
    expect(s.wrapper.findComponent(AppPage).props('title')).toBe('Staff');
  });

  it('picking another member, searched on the server, shows theirs', async () => {
    const s = await setup();
    await s.result('staff.member.list', FIRST);
    const picker = s.wrapper.findComponent(Combo);
    const options = await (picker.props('search') as (q: string) => Promise<ComboOption[]>)('');
    expect(options).toEqual([
      { id: 'm1', label: 'Ana López' },
      { id: 'm2', label: 'Bea Ruiz' },
    ]);
    picker.vm.$emit('update:modelValue', options[1]);
    await settle();
    expect(s.wrapper.findComponent(MemberSchedules).props('memberId')).toBe('m2');
    expect((s.find('staff-schedules-member').element as HTMLElement & { value?: unknown }).value).toBe('Bea Ruiz');
  });

  it('with no member at all: «No staff members yet» and «Add staff member», which opens Staff', async () => {
    const s = await setup();
    await s.result('staff.member.list', { rows: [], total: 0, limit: 1, offset: 0 });
    expect(s.find('staff-schedules-no-members').text()).toContain('No staff members yet');
    expect(s.find('staff-schedules-member').exists()).toBe(false);
    expect(s.wrapper.findComponent(MemberSchedules).exists()).toBe(false);
    await click(s.find('staff-schedules-add-member').element);
    await flush();
    expect(s.router.currentRoute.value.path).toBe('/staff/members');
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.result('staff.member.list', { rows: [], total: 0, limit: 1, offset: 0 });
    expect(s.find('staff-schedules-no-members').text()).toContain('Aún no hay miembros del staff');
    expect(s.find('staff-schedules-add-member').text()).toContain('Dar de alta un miembro');
  });
});

describe('SchedulesPage: the list fills the page', () => {
  it('the chosen member\'s schedules: AppPage `fill` and its DataTable `fill`, only stacks between them', async () => {
    const s = await setup();
    await s.result('staff.member.list', FIRST);
    expect(s.wrapper.findComponent(MemberSchedules).exists()).toBe(true);
    expect(listFillProblems(s.wrapper)).toEqual([]);
  });
});

/** An answer of the server that arrives when the test says. */
function deferred() {
  let resolve: (response: Response) => void = () => undefined;
  const promise = new Promise<Response>((done) => {
    resolve = done;
  });
  return { promise, resolve: (response: Response) => resolve(response) };
}

describe('SchedulesPage: the member in the address', () => {
  const BEA = member('m2', { first_name: 'Bea', last_name: 'Ruiz', full_name: 'Bea Ruiz' });
  const shownMember = (s: Awaited<ReturnType<typeof setup>>) => [
    s.wrapper.findComponent(MemberSchedules).exists() ? s.wrapper.findComponent(MemberSchedules).props('memberId') : null,
    s.find('staff-schedules-member').exists() ? (s.find('staff-schedules-member').element as HTMLElement & { value?: unknown }).value : undefined,
  ];

  it('picking a member puts them in the address, in place of the list there was', async () => {
    const s = await setup();
    await s.result('staff.member.list', FIRST);
    s.wrapper.findComponent(Combo).vm.$emit('update:modelValue', { id: 'm2', label: 'Bea Ruiz' });
    await settle();
    expect([s.router.currentRoute.value.fullPath, ...shownMember(s)]).toEqual(['/staff/schedules?member=m2', 'm2', 'Bea Ruiz']);
  });

  it('a link with its member shows theirs, read by their id, and says it is loading meanwhile', async () => {
    const later = deferred();
    const s = await setup({ path: '/staff/schedules?member=m2', answers: { '/api/staff/members/detail': () => later.promise } });
    await s.result('staff.member.list', FIRST);
    expect([s.find('staff-schedules-members-loading').exists(), ...shownMember(s)]).toEqual([true, null, undefined]);
    later.resolve(Response.json(BEA));
    await settle();
    expect(s.sent().filter((call) => call.path === '/api/staff/members/detail').map((call) => call.query)).toEqual([{ id: 'm2' }]);
    expect(shownMember(s)).toEqual(['m2', 'Bea Ruiz']);
  });

  it('the link of someone who left says why and shows the first by name', async () => {
    const gone = { error: { code: 'not_found', message: 'That staff member does not exist in this business.' } };
    const s = await setup({ path: '/staff/schedules?member=m9', answers: { '/api/staff/members/detail': [404, gone] } });
    await s.result('staff.member.list', FIRST);
    await settle();
    expect(vi.mocked(toastError)).toHaveBeenCalledWith('That staff member does not exist in this business.');
    expect([s.router.currentRoute.value.fullPath, ...shownMember(s)]).toEqual(['/staff/schedules', 'm1', 'Ana López']);
  });

  it('a member read late, after the address moved to another one, does not take their place', async () => {
    const later = deferred();
    const gone = deferred();
    const s = await setup({ path: '/staff/schedules?member=m2', answers: { '/api/staff/members/detail': () => later.promise } });
    await s.result('staff.member.list', FIRST);
    s.answerBy({ '/api/staff/members/detail': () => gone.promise });
    await s.router.replace('/staff/schedules?member=m9');
    s.answerBy({ '/api/staff/members/detail': [200, member('m3', { full_name: 'Carla Gil' })] });
    await s.router.replace('/staff/schedules?member=m3');
    later.resolve(Response.json(BEA));
    gone.resolve(Response.json({ error: { code: 'not_found', message: 'That staff member does not exist in this business.' } }, { status: 404 }));
    await settle();
    expect([s.router.currentRoute.value.fullPath, ...shownMember(s)]).toEqual(['/staff/schedules?member=m3', 'm3', 'Carla Gil']);
    expect(vi.mocked(toastError)).not.toHaveBeenCalled();
  });

  it('an empty choice from the picker, which cannot be cleared, keeps the member', async () => {
    const s = await setup({ path: '/staff/schedules?member=m2', answers: { '/api/staff/members/detail': [200, BEA] } });
    await s.result('staff.member.list', FIRST);
    await settle();
    s.wrapper.findComponent(Combo).vm.$emit('update:modelValue', null);
    await settle();
    expect([s.router.currentRoute.value.fullPath, ...shownMember(s)]).toEqual(['/staff/schedules?member=m2', 'm2', 'Bea Ruiz']);
  });

  it('a schedule opened on the first member by name writes that member in the address too, so its link shows the same list', async () => {
    const s = await setup();
    await s.result('staff.member.list', FIRST);
    await s.result('staff.schedule.list', page([schedule('s1')], 1, 100));
    s.wrapper.findComponent(DataTable as unknown as Component).vm.$emit('rowClick', schedule('s1'));
    await settle();
    expect(s.router.currentRoute.value.fullPath).toBe('/staff/schedules?member=m1&open=s1&modal=record');
  });
});
