// Types of apps/staff/schemas/schedules.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { ByIdIn, DeletedOut, PageIn } from './fields';

/** One weekday (Monday = 0); a weekday not sent is a day off. */
export interface DayIn {
  weekday: number;
  start_time: string;
  end_time: string;
  break_start?: string | null;
  break_end?: string | null;
  is_working?: boolean;
}

export interface ScheduleIn {
  name?: string;
  is_default?: boolean;
  effective_from?: string | null;
  effective_until?: string | null;
  days: DayIn[];
  member_id?: string | null;
  member?: string | null;
  /** The same on a retry, which answers with the schedule the first try made. */
  attempt_key?: string;
}

export interface ScheduleUpdateIn {
  id: string;
  name?: string;
  is_default?: boolean;
  effective_from?: string | null;
  effective_until?: string | null;
  days: DayIn[];
}

export interface SetActiveIn {
  id: string;
  is_active: boolean;
}

export interface ScheduleListIn extends PageIn {
  member_id?: string | null;
  member?: string | null;
}

export interface DayOut {
  weekday: number;
  start_time: string;
  end_time: string;
  break_start: string | null;
  break_end: string | null;
}

export interface ScheduleOut {
  id: string;
  member_id: string;
  name: string;
  is_default: boolean;
  effective_from: string | null;
  effective_until: string | null;
  is_active: boolean;
  days: DayOut[];
}

export interface ScheduleDetailOut extends ScheduleOut {
  /** Whose it is and its name: what tells it from another person's of that name. */
  label: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'staff.schedule.list': { input: ScheduleListIn; output: Page<ScheduleOut> };
    'staff.schedule.detail': { input: ByIdIn; output: ScheduleDetailOut };
    'staff.schedule.create': { input: ScheduleIn; output: ScheduleOut };
    'staff.schedule.update': { input: ScheduleUpdateIn; output: ScheduleOut };
    'staff.schedule.set_active': { input: SetActiveIn; output: ScheduleOut };
    'staff.schedule.delete': { input: ByIdIn; output: DeletedOut };
  }
}
