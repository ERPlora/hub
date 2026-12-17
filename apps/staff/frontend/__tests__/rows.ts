// A person, a role and a time-off request as the staff lists give them, for the tests of their screens.
import type { MemberOut } from '../operations/members';
import type { RoleOut } from '../operations/roles';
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
