// Types of apps/staff/schemas/time_off.py for the SDK; what they follow, in ./fields.d.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { ByIdIn, PageIn } from './fields';

export type LeaveType = 'vacation' | 'sick' | 'personal' | 'training' | 'other';
export type TimeOffStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

export interface TimeOffFieldsIn {
  leave_type?: LeaveType;
  start_date: string;
  end_date: string;
  is_full_day?: boolean;
  start_time?: string | null;
  end_time?: string | null;
  reason?: string;
  notes?: string;
}

export interface TimeOffIn extends TimeOffFieldsIn {
  member_id?: string | null;
  member?: string | null;
}

export type TimeOffRequestIn = TimeOffFieldsIn;

export interface TimeOffListIn extends PageIn {
  search?: string;
  member_id?: string;
  status?: TimeOffStatus;
  leave_type?: LeaveType;
  is_full_day?: boolean;
  approved_by_id?: string;
  date_from?: string;
  date_to?: string;
  start_date_from?: string;
  start_date_to?: string;
  end_date_from?: string;
  end_date_to?: string;
  sort?: string;
}

export type TodayIn = PageIn;
export type MyTimeOffIn = PageIn;

export interface TimeOffOut {
  id: string;
  member_id: string;
  member_name: string;
  leave_type: LeaveType;
  /** The type in the caller's language (the Home's «Today's time off»). */
  leave_type_label: string;
  start_date: string;
  end_date: string;
  is_full_day: boolean;
  start_time: string | null;
  end_time: string | null;
  status: TimeOffStatus;
  approved_by_id: string | null;
  approved_at: string | null;
}

export interface TimeOffDetailOut extends TimeOffOut {
  reason: string;
  notes: string;
  approved_by_name: string | null;
  created_at: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'staff.time_off.list': { input: TimeOffListIn; output: Page<TimeOffOut> };
    'staff.time_off.detail': { input: ByIdIn; output: TimeOffDetailOut };
    'staff.time_off.today': { input: TodayIn; output: Page<TimeOffOut> };
    'staff.time_off.mine': { input: MyTimeOffIn; output: Page<TimeOffDetailOut> };
    'staff.time_off.create': { input: TimeOffIn; output: TimeOffDetailOut };
    'staff.time_off.request': { input: TimeOffRequestIn; output: TimeOffDetailOut };
    'staff.time_off.approve': { input: ByIdIn; output: TimeOffDetailOut };
    'staff.time_off.reject': { input: ByIdIn; output: TimeOffDetailOut };
    'staff.time_off.cancel': { input: ByIdIn; output: TimeOffDetailOut };
  }
}
