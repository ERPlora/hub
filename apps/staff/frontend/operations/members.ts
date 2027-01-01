// Types of apps/staff/schemas/members.py for the SDK; what they follow, in ./fields.ts.
import type { CustomFieldValueIn, CustomFieldValueOut } from '../../../../base/frontend/operations/custom_fields';
import type { Page } from '../../../../frontend/sdk-types';
import type { MemberRefIn, NoInput, PageIn } from './fields';

export type MemberStatus = 'active' | 'inactive' | 'on_leave';

export type MemberSortKey =
  | 'name'
  | 'first_name'
  | 'last_name'
  | 'email'
  | 'phone'
  | 'role_name'
  | 'status'
  | 'is_bookable'
  | 'hire_date'
  | 'color'
  | 'user_id'
  | 'id';

export interface MemberListIn extends PageIn {
  search?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  phone?: string;
  status?: MemberStatus;
  role_id?: string;
  role_name?: string;
  is_bookable?: boolean;
  hire_date_from?: string;
  hire_date_to?: string;
  color?: string;
  user_id?: string;
  /** `<field id>:<value>` of the business's own fields that are a choice or a yes or no. */
  field_filters?: string[];
  /** A column, `-` first for descending. */
  sort?: string;
}

export interface MemberIn {
  first_name: string;
  last_name: string;
  email?: string;
  phone?: string;
  employee_number?: string;
  role_id?: string | null;
  role?: string | null;
  user_id?: string | null;
  hire_date?: string | null;
  status?: MemberStatus;
  is_bookable?: boolean;
  color?: string;
  specialties?: string;
  bio?: string;
  hourly_rate?: number;
  commission_rate?: string | number;
  notes?: string;
}

/** `attempt_key`: the same on a retry, which answers with the record the first try made. */
export interface MemberCreateIn extends MemberIn {
  field_values?: CustomFieldValueIn[];
  attempt_key?: string;
}

/** Only the fields sent change; `null` clears role_id, user_id and hire_date. */
export interface MemberPatchIn extends MemberRefIn {
  first_name?: string;
  last_name?: string;
  email?: string;
  phone?: string;
  employee_number?: string;
  role_id?: string | null;
  role?: string | null;
  user_id?: string | null;
  hire_date?: string | null;
  status?: MemberStatus;
  is_bookable?: boolean;
  color?: string;
  specialties?: string;
  bio?: string;
  hourly_rate?: number;
  commission_rate?: string | number;
  notes?: string;
  field_values?: CustomFieldValueIn[];
}

export interface TerminateIn extends MemberRefIn {
  termination_date?: string | null;
  reason?: string;
}

export interface BulkMemberIn {
  first_name: string;
  last_name: string;
  email?: string;
  phone?: string;
  role_id?: string | null;
  role?: string | null;
  hire_date?: string | null;
  hourly_rate?: number;
  is_bookable?: boolean;
  bio?: string;
  specialties?: string;
}

export interface BulkCreateIn {
  members: BulkMemberIn[];
}

export interface BulkCreatedOut {
  created: string[];
  skipped: { index: number; reason: string }[];
}

/** The directory's filters, sort and pages (the pay of the very rows on screen), and one member by id. */
export interface CompensationListIn extends MemberListIn {
  id?: string;
}

export interface MemberOut {
  id: string;
  first_name: string;
  last_name: string;
  full_name: string;
  email: string | null; // null for whoever does not see the team's contact details
  phone: string | null; // null for whoever does not see the team's contact details
  employee_number: string;
  role_id: string | null;
  role_name: string | null;
  user_id: string | null;
  status: MemberStatus;
  is_bookable: boolean;
  hire_date: string | null;
  color: string;
  /** Only in the directory, for whoever manages the records: its value in each of the business's own fields that has one. */
  field_values?: Record<string, string>;
  /** Only in one record read or saved, for whoever manages the records: the business's own fields with its values. */
  custom_fields?: CustomFieldValueOut[];
}

/** A row of the directory: its hourly rate in cents, null for whoever does not see the pay. */
export interface MemberRowOut extends MemberOut {
  hourly_rate: number | null;
}

export interface MemberDetailOut extends MemberOut {
  specialties: string;
  bio: string;
  created_at: string;
  updated_at: string;
}

export interface MemberMineOut extends MemberDetailOut {
  hourly_rate: number;
  commission_rate: string;
}

export interface MineOut {
  member: MemberMineOut | null;
}

/** Who «Me» is at the till (SALE-F16): the id and name of the caller's own record, never the pay. */
export interface CurrentMemberOut {
  member: { id: string; full_name: string } | null;
}

export interface CompensationOut {
  id: string;
  user_id: string | null;
  full_name: string;
  role_id: string | null;
  role_name: string | null;
  status: MemberStatus;
  hourly_rate: number;
  commission_rate: string;
  notes: string;
}

export interface MemberStatsOut {
  total: number;
  active: number;
  on_leave: number;
  inactive: number;
  absent_today: number;
  pending_time_off: number;
}

export interface TerminatedOut {
  id: string;
  termination_date: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'staff.member.list': { input: MemberListIn; output: Page<MemberRowOut> };
    'staff.member.detail': { input: MemberRefIn; output: MemberDetailOut };
    'staff.member.mine': { input: NoInput; output: MineOut };
    'staff.member.current': { input: NoInput; output: CurrentMemberOut };
    'staff.member.compensation': { input: CompensationListIn; output: Page<CompensationOut> };
    'staff.member.stats': { input: NoInput; output: MemberStatsOut };
    'staff.member.create': { input: MemberCreateIn; output: MemberDetailOut };
    'staff.member.bulk_create': { input: BulkCreateIn; output: BulkCreatedOut };
    'staff.member.update': { input: MemberPatchIn; output: MemberDetailOut };
    'staff.member.deactivate': { input: MemberRefIn; output: MemberDetailOut };
    'staff.member.terminate': { input: TerminateIn; output: TerminatedOut };
  }
}
