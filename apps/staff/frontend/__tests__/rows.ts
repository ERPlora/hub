// A person, a role, a time-off request and a schedule as the staff lists give them, for the tests of their screens.
import type { MemberOut } from '../operations/members';
import type { RoleOut } from '../operations/roles';
import type { ScheduleOut } from '../operations/schedules';
import type { TimeOffOut } from '../operations/time_off';

export const member = (id: string, over: Partial<MemberOut> = {}): MemberOut => ({
  id,
  first_name: 'Ana',
  last_name: 'López',
  full_name: 'Ana López',
  email: 'ana@example.com',
  phone: '600',
  employee_number: '',
  role_id: 'r1',
  role_name: 'Stylist',
  user_id: null,
  status: 'active',
  is_bookable: true,
  hire_date: null,
  color: '',
  ...over,
});

export const role = (id: string, over: Partial<RoleOut> = {}): RoleOut => ({
  id,
  name: 'Stylist',
  description: 'Cuts and colour',
  color: '#AA3300',
  order: 0,
  is_active: true,
  member_count: 3,
  ...over,
});

export const timeOff = (id: string, over: Partial<TimeOffOut> = {}): TimeOffOut => ({
  id,
  member_id: 'm1',
  member_name: 'Ana López',
  leave_type: 'vacation',
  leave_type_label: 'Vacation',
  start_date: '2026-11-02',
  end_date: '2026-11-06',
  is_full_day: true,
  start_time: null,
  end_time: null,
  status: 'pending',
  approved_by_id: null,
  approved_at: null,
  ...over,
});

export const schedule = (id: string, over: Partial<ScheduleOut> = {}): ScheduleOut => ({
  id,
  member_id: 'm1',
  name: 'Regular schedule',
  is_default: true,
  effective_from: null,
  effective_until: null,
  is_active: true,
  days: [
    { weekday: 0, start_time: '09:00:00', end_time: '18:00:00', break_start: '13:00:00', break_end: '14:00:00' },
    { weekday: 2, start_time: '10:00:00', end_time: '16:00:00', break_start: null, break_end: null },
  ],
  ...over,
});
