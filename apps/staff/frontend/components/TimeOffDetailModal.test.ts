// STAFF-F08 and STAFF-F18: a time-off request opened from its row, read only — who, its type, its days (a part day
// with its hours), its status, its reason, its notes and who approved it — following `staff.time_off.detail` live.
// The server gives the person their own and everyone's only to whoever may see them: what it refuses is said here.
import { FormModal } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import type { TimeOffDetailOut } from '../../../../frontend/generated/operation-types/staff';
import { click, errorFrame, flush, mountStaff, settle } from '../__tests__/mount-staff';
import TimeOffDetailModal from './TimeOffDetailModal.vue';

const OP = 'staff.time_off.detail';
const REQUEST: TimeOffDetailOut = {
  id: 't9',
  member_id: 'm2',
  member_name: 'Bea Ruiz',
  leave_type: 'personal',
  leave_type_label: 'Personal',
  start_date: '2026-12-15',
  end_date: '2026-12-17',
  is_full_day: true,
  start_time: null,
  end_time: null,
  status: 'approved',
  approved_by_id: 'u1',
  approved_at: '2026-12-09T10:00:00Z',
  reason: 'Day off',
  notes: 'Back on Friday',
  approved_by_name: 'Ana López',
  created_at: '2026-12-08T10:00:00Z',
};

async function setup(locale: 'en' | 'es' = 'en') {
  const m = await mountStaff(TimeOffDetailModal, { props: { timeOffId: 't9', open: true }, locale });
  await settle();
  await m.live();
  const fields = () =>
    [...((m.inDoc('staff-time-off-detail-fields') as HTMLElement | null)?.querySelectorAll('[data-testid="staff-time-off-detail-field"]') ?? [])].map(
      (el) => [el.querySelector('dt')?.textContent?.trim(), el.querySelector('dd')?.textContent?.trim()],
    );
  return { ...m, fields, show: (data: TimeOffDetailOut) => m.result(OP, data) };
}

describe('TimeOffDetailModal (STAFF-F08, F18)', () => {
  it('follows the request it opens', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ id: 't9' }]);
  });

  it('says it is loading until the request comes', async () => {
    const s = await setup();
    expect(s.inDoc('staff-time-off-detail-loading')?.textContent?.trim()).toBe('Loading…');
    expect(s.inDoc('staff-time-off-detail-fields')).toBeNull();
  });

  it('reads who, its type, its days, its status, its reason, its notes and who approved it', async () => {
    const s = await setup();
    await s.show(REQUEST);
    expect(s.inDoc('staff-time-off-detail')?.getAttribute('aria-label')).toBe('Time off · Bea Ruiz');
    expect(s.fields()).toEqual([
      ['Member', 'Bea Ruiz'],
      ['Type', 'Personal'],
      ['From', '12/15/2026'],
      ['To', '12/17/2026'],
      ['Status', 'Approved'],
      ['Reason', 'Day off'],
      ['Notes', 'Back on Friday'],
      ['Approved by', 'Ana López'],
    ]);
  });

  it('a part day with its hours; what it does not have, a dash', async () => {
    const s = await setup();
    await s.show({
      ...REQUEST,
      start_date: '2026-12-15',
      end_date: '2026-12-15',
      is_full_day: false,
      start_time: '09:00:00',
      end_time: '13:00:00',
      status: 'pending',
      reason: '',
      notes: ' ',
      approved_by_name: null,
    });
    expect(s.fields().slice(2)).toEqual([
      ['From', '12/15/2026 9:00 AM'],
      ['To', '12/15/2026 1:00 PM'],
      ['Status', 'Pending'],
      ['Reason', '—'],
      ['Notes', '—'],
      ['Approved by', '—'],
    ]);
  });

  it('several days with hours: the days, and the hours of each day apart', async () => {
    const s = await setup('es');
    await s.show({ ...REQUEST, is_full_day: false, start_time: '11:00:00', end_time: '14:00:00' });
    expect(s.fields().slice(2, 6)).toEqual([
      ['Desde', '15/12/2026'],
      ['Hasta', '17/12/2026'],
      ['Cada día', '11:00–14:00'],
      ['Estado', 'Aprobada'],
    ]);
  });

  it('a request the server does not give says why, and nothing else', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(OP), 'not_found'));
    await flush();
    expect(s.inDoc('staff-time-off-detail-error')?.textContent).toContain('msg not_found');
    expect(s.inDoc('staff-time-off-detail-fields')).toBeNull();
  });

  it('is read only: one «Close», which closes it', async () => {
    const s = await setup();
    await s.show(REQUEST);
    expect(s.wrapper.findComponent(FormModal).props('readonly')).toBe(true);
    expect(s.inDoc('staff-time-off-detail-submit')).toBeNull();
    await click(s.inDoc('staff-time-off-detail-done'));
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('speaks Spanish', async () => {
    const s = await setup('es');
    await s.show(REQUEST);
    expect(s.inDoc('staff-time-off-detail')?.getAttribute('aria-label')).toBe('Ausencia · Bea Ruiz');
    expect(s.fields()).toEqual([
      ['Miembro', 'Bea Ruiz'],
      ['Tipo', 'Asuntos propios'],
      ['Desde', '15/12/2026'],
      ['Hasta', '17/12/2026'],
      ['Estado', 'Aprobada'],
      ['Motivo', 'Day off'],
      ['Notas', 'Back on Friday'],
      ['Aprobada por', 'Ana López'],
    ]);
  });
});
