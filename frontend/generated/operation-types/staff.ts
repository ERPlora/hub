// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface BaseCustomFieldValueIn {
  /** The field's id. */
  field_id: string;
  /** The value as text: a number, a date YYYY-MM-DD, true/false, one of a select's options, or empty to clear it. */
  value: string;
}

export interface BaseCustomFieldValueOut {
  /** The field's id. */
  field_id: string;
  /** The field's name. */
  name: string;
  /** The field's type. */
  field_type: 'text' | 'number' | 'date' | 'boolean' | 'select' | 'textarea';
  /** The choices of a select field. */
  options: string[];
  /** Whether the field is required. */
  is_required: boolean;
  /** The field's place on the record. */
  sort_order: number;
  /** The record's value; empty when unset. */
  value: string;
}

/** An approved absence covering the day, without its type or reason. */
export interface AbsenceOut {
  is_full_day: boolean;
  start_time: string | null;
  end_time: string | null;
}

export interface AccountListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, for the next pages. */
  offset?: number;
  /** Text to look for in the account's name or email. */
  search?: string | null;
  /** Only this business user (to name the one a record hangs from). */
  user_id?: string | null;
}

export interface AccountOut {
  /** The business user's id, for user_id of a record. */
  user_id: string;
  /** Its name, or its email when it has none. */
  name: string;
}

export interface AvailabilityDayOut {
  date: string;
  /** The schedule that governs the day; null = none (do not refuse on shifts). */
  schedule_id: string | null;
  /** The working stretches of the day, split by the break. */
  shifts: IntervalOut[];
  /** Approved absences covering the day. */
  time_off: AbsenceOut[];
  /** The shifts minus the approved absences. */
  available: IntervalOut[];
}

export interface AvailabilityIn {
  /** The staff member's id. Give it, or their name in `member`. */
  member_id?: string | null;
  /** The staff member's name (first name, full name or part of it) when the id is not known. */
  member?: string | null;
  /** First day (YYYY-MM-DD), in the business's calendar. */
  date_from: string;
  /** Last day (YYYY-MM-DD); at most 731 days after the first. */
  date_to: string;
}

export interface AvailabilityOut {
  member_id: string;
  days: AvailabilityDayOut[];
}

export interface BulkCreateIn {
  /** The people to add, 1 to 100 rows; each one is born active. */
  members: BulkMemberIn[];
}

export interface BulkCreatedOut {
  created: string[];
  skipped: BulkSkippedOut[];
}

/** One row of a batch. Its own problems (a blank name, a bad email or date, a negative rate, a role that is not this business's) skip the row with a reason; the rest of the batch goes in. */
export interface BulkMemberIn {
  /** First name. */
  first_name: string;
  /** Last name(s). */
  last_name: string;
  /** Email address; empty for none. */
  email?: string;
  /** Phone number, as written; empty for none. */
  phone?: string;
  /** Id of the role (a catalogue label such as «stylist»; it grants no permission). */
  role_id?: string | null;
  /** Name of the role, when its id is not known (an active role of this business). */
  role?: string | null;
  /** Hire date (YYYY-MM-DD). */
  hire_date?: string | null;
  /** Hourly rate in cents: the minor unit of the business's currency (1250 = 12.50 in euros or złoty, ¥1,250 in yen). Needs the pay permission. */
  hourly_rate?: number;
  /** Whether the person takes appointments. */
  is_bookable?: boolean;
  /** Short biography. */
  bio?: string;
  /** Specialties, as free text. */
  specialties?: string;
}

export interface BulkSkippedOut {
  /** Position of the row in the batch, from 0. */
  index: number;
  /** name_required, invalid_email, invalid_hire_date, negative_hourly_rate or role_not_found. */
  reason: string;
}

export interface ByIdIn {
  /** The id. */
  id: string;
}

/** Who can earn a commission, with their rate. A sale names its professional by the record's id; what each one earned in a period is ``staff.commission.report``. */
export interface CommissionOut {
  /** The staff record's id. */
  id: string;
  /** The business user's id; null when the record has none. */
  user_id: string | null;
  full_name: string;
  role_id: string | null;
  role_name: string | null;
  /** Commission, in percent: commission = gross x rate / 100. */
  commission_rate: string;
}

export interface CommissionReportIn {
  /** today (the default), yesterday, this_week (from Monday) or this_month (from the 1st), in business days up to today. date_from and date_to replace it. */
  period?: 'today' | 'yesterday' | 'this_week' | 'this_month';
  /** A period of your own: its first business day (YYYY-MM-DD), with date_to. */
  date_from?: string | null;
  /** A period of your own: its last business day (YYYY-MM-DD), at most 731 days after date_from. */
  date_to?: string | null;
}

export interface CommissionReportOut {
  /** The period's first business day. */
  date_from: string;
  /** The period's last business day. */
  date_to: string;
  /** False when the business has no Sales: there is nothing to work a commission out from. */
  sales_available: boolean;
  /** Everyone who can earn a commission (active or on leave), also without sales, and whoever sold in the period though inactive or terminated, by name. */
  rows: CommissionReportRow[];
  /** What the rows sold, in cents. */
  total_sold: number;
  /** The rows' commissions added up, in cents. */
  total_commission: number;
}

export interface CommissionReportRow {
  /** The staff record's id. */
  member_id: string;
  full_name: string;
  role_name: string | null;
  /** active or on_leave (who can earn a commission); inactive or terminated when they sold in the period. */
  status: 'active' | 'inactive' | 'on_leave' | 'terminated';
  /** Commission, in percent. */
  commission_rate: string;
  /** What they sold in the period, refunds and the vouchers they sold taken off and the value of the voucher sessions they did added, in cents. */
  sold: number;
  /** sold x rate / 100, in cents, rounded half up once. */
  commission: number;
}

export interface CommissionSummaryIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, for the next pages. */
  offset?: number;
  /** Text to look for in the name. */
  search?: string | null;
}

/** The directory's filters, sort and pages (a screen reads the pay of the very rows it shows), and one member by id. */
export interface CompensationListIn {
  /** Only records with these values in the custom fields that are a choice or a yes or no, each as <field id>:<value> (an option, true or false); the ids are in base.record_field.list. */
  field_filters?: string[];
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, for the next pages. */
  offset?: number;
  /** Text to look for in the name, employee number or role, in the email and phone for whoever sees the team's contact details, and in the text custom fields for whoever manages the records. */
  search?: string | null;
  /** Keep the records whose first name contains this. */
  first_name?: string | null;
  /** Keep the records whose last name contains this. */
  last_name?: string | null;
  /** Keep the records whose email contains this. */
  email?: string | null;
  /** Keep the records whose phone contains this. */
  phone?: string | null;
  /** Keep the records in this status. */
  status?: 'active' | 'inactive' | 'on_leave' | null;
  /** Keep the records with this role (by id). */
  role_id?: string | null;
  /** Keep the records with this role (by its exact name). */
  role_name?: string | null;
  /** Keep only the bookable (true) or the not bookable (false). */
  is_bookable?: boolean | null;
  /** Keep the records hired on or after this date. */
  hire_date_from?: string | null;
  /** Keep the records hired on or before this date. */
  hire_date_to?: string | null;
  /** Keep the records with this colour (#RRGGBB). */
  color?: string | null;
  /** Keep the record linked to this business user. */
  user_id?: string | null;
  /** Column to sort by; a leading '-' sorts descending. */
  sort?: 'name' | '-name' | 'first_name' | '-first_name' | 'last_name' | '-last_name' | 'role_name' | '-role_name' | 'status' | '-status' | 'is_bookable' | '-is_bookable' | 'hire_date' | '-hire_date' | 'color' | '-color' | 'user_id' | '-user_id' | 'id' | '-id';
  /** Only this staff member. */
  id?: string | null;
}

export interface CompensationOut {
  id: string;
  user_id: string | null;
  full_name: string;
  role_id: string | null;
  role_name: string | null;
  status: 'active' | 'inactive' | 'on_leave';
  /** Hourly rate in cents. */
  hourly_rate: number;
  /** Commission, in percent. */
  commission_rate: string;
  /** Private HR notes. */
  notes: string;
}

export interface CurrentMemberOut {
  /** The caller's own record, its id and name only; null without one. */
  member: CurrentMemberRecordOut | null;
}

export interface CurrentMemberRecordOut {
  id: string;
  full_name: string;
}

/** One weekday (Monday = 0): a stretch with an optional break inside it. An hour it does not say is the business's default working day (Staff settings). */
export interface DayIn {
  /** Day of the week: 0 Monday … 6 Sunday. */
  weekday: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  /** Start of the working day (HH:MM), only when the person says it; empty: the business's default working day (Staff settings). */
  start_time?: string | null;
  /** End of the working day (HH:MM), after the start, only when the person says it; empty: the business's default working day. */
  end_time?: string | null;
  /** Start of the break (HH:MM), inside the working day; a day without any of its hours takes the default working day's break. */
  break_start?: string | null;
  /** End of the break (HH:MM); with its start, or neither. */
  break_end?: string | null;
  /** false = the person does not work that day (its hours are ignored). */
  is_working?: boolean;
}

export interface DayOut {
  /** 0 Monday … 6 Sunday. */
  weekday: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  start_time: string;
  end_time: string;
  break_start: string | null;
  break_end: string | null;
}

export interface DeletedOut {
  id: string;
}

export interface IntervalOut {
  start: string;
  end: string;
}

export interface MemberCreateIn {
  /** First name. */
  first_name: string;
  /** Last name(s). */
  last_name: string;
  /** Email address; empty for none. */
  email?: string;
  /** Phone number, as written; empty for none. */
  phone?: string;
  /** The business's own employee number; empty for none. */
  employee_number?: string;
  /** Id of the role (a catalogue label such as «stylist»; it grants no permission). */
  role_id?: string | null;
  /** Name of the role, when its id is not known (an active role of this business). */
  role?: string | null;
  /** Id of the business user (account) the record hangs from, the user_id staff.account.list gives; one user, one live record. */
  user_id?: string | null;
  /** Hire date (YYYY-MM-DD). */
  hire_date?: string | null;
  /** Status the record is born with; active by default. */
  status?: 'active' | 'inactive' | 'on_leave';
  /** Whether the person takes appointments. */
  is_bookable?: boolean;
  /** Colour of the person in the agenda, as #RRGGBB; empty for none. */
  color?: string;
  /** Specialties, as free text. */
  specialties?: string;
  /** Short biography. */
  bio?: string;
  /** Hourly rate in cents: the minor unit of the business's currency (1250 = 12.50 in euros or złoty, ¥1,250 in yen). Needs the pay permission. */
  hourly_rate?: number;
  /** Commission as a percentage from 0 to 100, with up to two decimals. Needs the pay permission. */
  commission_rate?: number | string;
  /** Private HR notes; only shown with the pay. Needs the pay permission. */
  notes?: string;
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** The custom fields' values; the ones not sent stay as they are. When sent, every required field must end up with a value. */
  field_values?: BaseCustomFieldValueIn[] | null;
}

export interface MemberDetailIn {
  /** The staff member's id. Give it, or their name in `member`. */
  id?: string | null;
  /** The staff member's name (first name, full name or part of it) when the id is not known. */
  member?: string | null;
}

/** A record as whoever works with the team reads it; one's own (``MemberMineOut``) has no custom fields. */
export interface MemberDetailOut {
  id: string;
  first_name: string;
  last_name: string;
  full_name: string;
  /** Email address; empty for none, and null for whoever does not see the team's contact details. */
  email: string | null;
  /** Phone number, as written; empty for none, and null for whoever does not see the team's contact details. */
  phone: string | null;
  employee_number: string;
  role_id: string | null;
  role_name: string | null;
  /** The business user the record hangs from, if any. */
  user_id: string | null;
  status: 'active' | 'inactive' | 'on_leave';
  is_bookable: boolean;
  hire_date: string | null;
  color: string;
  specialties: string;
  bio: string;
  created_at: string;
  updated_at: string;
  /** The active custom fields with its values; none for whoever does not manage the records. */
  custom_fields: BaseCustomFieldValueOut[];
}

export interface MemberListIn {
  /** Only records with these values in the custom fields that are a choice or a yes or no, each as <field id>:<value> (an option, true or false); the ids are in base.record_field.list. */
  field_filters?: string[];
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, for the next pages. */
  offset?: number;
  /** Text to look for in the name, employee number or role, in the email and phone for whoever sees the team's contact details, and in the text custom fields for whoever manages the records. */
  search?: string | null;
  /** Keep the records whose first name contains this. */
  first_name?: string | null;
  /** Keep the records whose last name contains this. */
  last_name?: string | null;
  /** Keep the records whose email contains this. */
  email?: string | null;
  /** Keep the records whose phone contains this. */
  phone?: string | null;
  /** Keep the records in this status. */
  status?: 'active' | 'inactive' | 'on_leave' | null;
  /** Keep the records with this role (by id). */
  role_id?: string | null;
  /** Keep the records with this role (by its exact name). */
  role_name?: string | null;
  /** Keep only the bookable (true) or the not bookable (false). */
  is_bookable?: boolean | null;
  /** Keep the records hired on or after this date. */
  hire_date_from?: string | null;
  /** Keep the records hired on or before this date. */
  hire_date_to?: string | null;
  /** Keep the records with this colour (#RRGGBB). */
  color?: string | null;
  /** Keep the record linked to this business user. */
  user_id?: string | null;
  /** Column to sort by; a leading '-' sorts descending. */
  sort?: 'name' | '-name' | 'first_name' | '-first_name' | 'last_name' | '-last_name' | 'role_name' | '-role_name' | 'status' | '-status' | 'is_bookable' | '-is_bookable' | 'hire_date' | '-hire_date' | 'color' | '-color' | 'user_id' | '-user_id' | 'id' | '-id';
}

export interface MemberMineOut {
  id: string;
  first_name: string;
  last_name: string;
  full_name: string;
  /** Email address; empty for none. */
  email: string;
  /** Phone number, as written; empty for none. */
  phone: string;
  employee_number: string;
  role_id: string | null;
  role_name: string | null;
  /** The business user the record hangs from, if any. */
  user_id: string | null;
  status: 'active' | 'inactive' | 'on_leave';
  is_bookable: boolean;
  hire_date: string | null;
  color: string;
  specialties: string;
  bio: string;
  created_at: string;
  updated_at: string;
  /** Hourly rate in cents. */
  hourly_rate: number;
  /** Commission, in percent. */
  commission_rate: string;
}

/** Only the fields sent are changed. ``null`` clears ``role_id``, ``user_id`` and ``hire_date`` and leaves any other field as it is. */
export interface MemberPatchIn {
  /** The staff member's id. Give it, or their name in `member`. */
  id?: string | null;
  /** The staff member's name (first name, full name or part of it) when the id is not known. */
  member?: string | null;
  /** First name. */
  first_name?: string | null;
  /** Last name(s). */
  last_name?: string | null;
  /** Email address; empty for none. */
  email?: string | null;
  /** Phone number, as written; empty for none. */
  phone?: string | null;
  /** The business's own employee number; empty for none. */
  employee_number?: string | null;
  /** Id of the role (a catalogue label such as «stylist»; it grants no permission). Send null to remove the role. */
  role_id?: string | null;
  /** Name of the role, when its id is not known (an active role of this business). */
  role?: string | null;
  /** Id of the business user (account) the record hangs from, the user_id staff.account.list gives; one user, one live record. Send null to unlink it. */
  user_id?: string | null;
  /** Hire date (YYYY-MM-DD). Send null to clear it. */
  hire_date?: string | null;
  /** New status: active, on_leave or inactive (inactive refuses live time off). */
  status?: 'active' | 'inactive' | 'on_leave' | null;
  /** Whether the person takes appointments. */
  is_bookable?: boolean | null;
  /** Colour of the person in the agenda, as #RRGGBB; empty for none. */
  color?: string | null;
  /** Specialties, as free text. */
  specialties?: string | null;
  /** Short biography. */
  bio?: string | null;
  /** Hourly rate in cents: the minor unit of the business's currency (1250 = 12.50 in euros or złoty, ¥1,250 in yen). Needs the pay permission. */
  hourly_rate?: number | null;
  /** Commission as a percentage from 0 to 100, with up to two decimals. Needs the pay permission. */
  commission_rate?: number | string | null;
  /** Private HR notes; only shown with the pay. Needs the pay permission. */
  notes?: string | null;
  /** The custom fields' values; the ones not sent stay as they are. When sent, every required field must end up with a value. */
  field_values?: BaseCustomFieldValueIn[] | null;
}

export interface MemberRefIn {
  /** The staff member's id. Give it, or their name in `member`. */
  id?: string | null;
  /** The staff member's name (first name, full name or part of it) when the id is not known. */
  member?: string | null;
}

/** A row of the directory, with the pay its «Rate/h» column shows to whoever may see it. */
export interface MemberRowOut {
  id: string;
  first_name: string;
  last_name: string;
  full_name: string;
  /** Email address; empty for none, and null for whoever does not see the team's contact details. */
  email: string | null;
  /** Phone number, as written; empty for none, and null for whoever does not see the team's contact details. */
  phone: string | null;
  employee_number: string;
  role_id: string | null;
  role_name: string | null;
  /** The business user the record hangs from, if any. */
  user_id: string | null;
  status: 'active' | 'inactive' | 'on_leave';
  is_bookable: boolean;
  hire_date: string | null;
  color: string;
  /** Its value in each active custom field that has one, by the field's id. */
  field_values: Record<string, string>;
  /** Hourly rate in cents; only to whoever sees the pay. */
  hourly_rate: number | null;
}

export interface MemberStatsOut {
  /** Records that are not terminated. */
  total: number;
  active: number;
  on_leave: number;
  inactive: number;
  /** People with approved time off covering today. */
  absent_today: number;
  /** Time-off requests waiting for an answer. */
  pending_time_off: number;
}

export interface MineOut {
  /** The caller's own record; null without one. */
  member: MemberMineOut | null;
}

export interface MyTimeOffIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, for the next pages. */
  offset?: number;
}

export interface Page_AccountOut_ {
  rows: AccountOut[];
  /** Rows that match, over all pages. */
  total: number;
  limit: number;
  offset: number;
}

export interface Page_CommissionOut_ {
  rows: CommissionOut[];
  /** Rows that match, over all pages. */
  total: number;
  limit: number;
  offset: number;
}

export interface Page_CompensationOut_ {
  rows: CompensationOut[];
  /** Rows that match, over all pages. */
  total: number;
  limit: number;
  offset: number;
}

export interface Page_MemberRowOut_ {
  rows: MemberRowOut[];
  /** Rows that match, over all pages. */
  total: number;
  limit: number;
  offset: number;
}

export interface Page_RoleOut_ {
  rows: RoleOut[];
  /** Rows that match, over all pages. */
  total: number;
  limit: number;
  offset: number;
}

export interface Page_ScheduleOut_ {
  rows: ScheduleOut[];
  /** Rows that match, over all pages. */
  total: number;
  limit: number;
  offset: number;
}

export interface Page_TimeOffDetailOut_ {
  rows: TimeOffDetailOut[];
  /** Rows that match, over all pages. */
  total: number;
  limit: number;
  offset: number;
}

export interface Page_TimeOffOut_ {
  rows: TimeOffOut[];
  /** Rows that match, over all pages. */
  total: number;
  limit: number;
  offset: number;
}

export interface RoleIn {
  /** Name of the role, unique in the business (e.g. «Stylist»). */
  name: string;
  /** What the role does (optional). */
  description?: string;
  /** Colour as #RRGGBB; empty for none. */
  color?: string;
  /** Position among the roles (0 first). */
  order?: number;
}

export interface RoleListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, for the next pages. */
  offset?: number;
  /** Text to look for in the name or the description. */
  search?: string | null;
  /** Keep only the active (true) or the retired (false) roles. */
  is_active?: boolean | null;
  /** Keep the roles with this colour (#RRGGBB). */
  color?: string | null;
  /** Keep the roles with at least this many active people. */
  member_count_min?: number | null;
  /** Keep the roles with at most this many active people. */
  member_count_max?: number | null;
  /** Column to sort by; a leading '-' sorts descending. */
  sort?: 'name' | '-name' | 'description' | '-description' | 'color' | '-color' | 'order' | '-order' | 'is_active' | '-is_active' | 'member_count' | '-member_count' | 'id' | '-id';
}

export interface RoleOut {
  id: string;
  name: string;
  description: string;
  color: string;
  order: number;
  is_active: boolean;
  /** Active people with this role. */
  member_count: number;
}

/** Only the fields sent are changed; ``null`` leaves a field as it is. */
export interface RolePatchIn {
  /** The role's id. */
  id: string;
  /** New name. */
  name?: string | null;
  /** New description. */
  description?: string | null;
  /** New colour as #RRGGBB. */
  color?: string | null;
  /** New position among the roles. */
  order?: number | null;
  /** false retires the role (no longer offered); true brings it back. */
  is_active?: boolean | null;
}

export interface ScheduleDetailOut {
  id: string;
  member_id: string;
  name: string;
  is_default: boolean;
  effective_from: string | null;
  effective_until: string | null;
  is_active: boolean;
  /** The working days; a weekday missing is a day off. */
  days: DayOut[];
  /** Whose it is and its name: what tells it from another person's of that name. */
  label: string;
}

export interface ScheduleIn {
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** Name of the schedule, only when the person gives one; empty: the Hub names it as its screens do, in the person's language. */
  name?: string;
  /** Whether it is the person's usual schedule (only one is). */
  is_default?: boolean;
  /** First day it applies (YYYY-MM-DD); empty = always. */
  effective_from?: string | null;
  /** Last day it applies (YYYY-MM-DD); empty = no end. */
  effective_until?: string | null;
  /** The week: one entry per weekday, at least one working day; a weekday not sent is a day off. */
  days: DayIn[];
  /** The staff member's id. Give it, or their name in `member`. */
  member_id?: string | null;
  /** The staff member's name (first name, full name or part of it) when the id is not known. */
  member?: string | null;
}

export interface ScheduleListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, for the next pages. */
  offset?: number;
  /** The staff member's id. Give it, or their name in `member`. */
  member_id?: string | null;
  /** The staff member's name (first name, full name or part of it) when the id is not known. */
  member?: string | null;
}

export interface ScheduleOut {
  id: string;
  member_id: string;
  name: string;
  is_default: boolean;
  effective_from: string | null;
  effective_until: string | null;
  is_active: boolean;
  /** The working days; a weekday missing is a day off. */
  days: DayOut[];
}

export interface ScheduleRefIn {
  /** The schedule's id. */
  id: string;
}

/** Replaces the week. The other fields keep their value when not sent; ``null`` clears a date. */
export interface ScheduleUpdateIn {
  /** The schedule's id. */
  id: string;
  /** New name; empty: the name the Hub gives a schedule without one, in the person's language. */
  name?: string | null;
  /** Whether it becomes (or stops being) the usual schedule. */
  is_default?: boolean | null;
  /** First day it applies; null = always. */
  effective_from?: string | null;
  /** Last day it applies; null = no end. */
  effective_until?: string | null;
  /** The week: one entry per weekday, at least one working day; a weekday not sent is a day off. */
  days: DayIn[];
}

export interface SetActiveIn {
  /** The schedule's id. */
  id: string;
  /** false: the schedule never governs a day; true: it does again. */
  is_active: boolean;
}

/** The default working day, which proposes the week of a new schedule; only what is sent changes. The old module's other eight settings changed nothing and are retired: sending one is refused by its name. */
export interface SettingsIn {
  /** Working day starts (HH:MM). */
  default_work_start?: string | null;
  /** Working day ends (HH:MM), after the start. */
  default_work_end?: string | null;
  /** Break duration, 0 to 480 minutes, shorter than the working day. */
  default_break_duration?: number | null;
}

export interface SettingsOut {
  /** HH:MM. */
  default_work_start: string;
  /** HH:MM. */
  default_work_end: string;
  default_break_duration: number;
}

/** ``termination_date`` empty = today, in the business's time zone. */
export interface TerminateIn {
  /** The staff member's id. Give it, or their name in `member`. */
  id?: string | null;
  /** The staff member's name (first name, full name or part of it) when the id is not known. */
  member?: string | null;
  /** Last working day (YYYY-MM-DD); empty means today. */
  termination_date?: string | null;
  /** Why the person leaves (optional, up to 500 characters). */
  reason?: string;
}

export interface TerminatedOut {
  id: string;
  termination_date: string;
}

export interface TimeOffDetailOut {
  id: string;
  member_id: string;
  member_name: string;
  leave_type: 'vacation' | 'sick' | 'personal' | 'training' | 'other';
  /** The type in the caller's language (e.g. Vacation). */
  leave_type_label: string;
  start_date: string;
  end_date: string;
  is_full_day: boolean;
  start_time: string | null;
  end_time: string | null;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  /** The business user who approved it. */
  approved_by_id: string | null;
  approved_at: string | null;
  reason: string;
  notes: string;
  approved_by_name: string | null;
  created_at: string;
}

export interface TimeOffIn {
  /** vacation, sick (sick leave), personal, training or other. */
  leave_type?: 'vacation' | 'sick' | 'personal' | 'training' | 'other';
  /** First day off (YYYY-MM-DD). */
  start_date: string;
  /** Last day off (YYYY-MM-DD), not before the first. */
  end_date: string;
  /** true = whole days; false = only the hours below, on each day. */
  is_full_day?: boolean;
  /** From what time (HH:MM), for a part-day absence. */
  start_time?: string | null;
  /** Until what time (HH:MM), for a part-day absence. */
  end_time?: string | null;
  /** Why (optional; private, only for managers and the person). */
  reason?: string;
  /** Notes (optional; private, only for managers and the person). */
  notes?: string;
  /** The staff member's id. Give it, or their name in `member`. */
  member_id?: string | null;
  /** The staff member's name (first name, full name or part of it) when the id is not known. */
  member?: string | null;
}

export interface TimeOffListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, for the next pages. */
  offset?: number;
  /** Text to look for in the person's name. */
  search?: string | null;
  /** Only this staff member's time off. */
  member_id?: string | null;
  /** pending, approved, rejected or cancelled. */
  status?: 'pending' | 'approved' | 'rejected' | 'cancelled' | null;
  /** vacation, sick, personal, training or other. */
  leave_type?: 'vacation' | 'sick' | 'personal' | 'training' | 'other' | null;
  /** Only whole days (true) or only part days (false). */
  is_full_day?: boolean | null;
  /** Only the time off approved by this business user. */
  approved_by_id?: string | null;
  /** Only the time off that reaches this day or later. */
  date_from?: string | null;
  /** Only the time off that starts on this day or earlier. */
  date_to?: string | null;
  /** Only the time off starting on or after this day. */
  start_date_from?: string | null;
  /** Only the time off starting on or before this day. */
  start_date_to?: string | null;
  /** Only the time off ending on or after this day. */
  end_date_from?: string | null;
  /** Only the time off ending on or before this day. */
  end_date_to?: string | null;
  /** Column to sort by; a leading '-' sorts descending. */
  sort?: 'start_date' | '-start_date' | 'end_date' | '-end_date' | 'member_name' | '-member_name' | 'leave_type' | '-leave_type' | 'status' | '-status' | 'is_full_day' | '-is_full_day' | 'approved_at' | '-approved_at' | 'id' | '-id';
}

export interface TimeOffOut {
  id: string;
  member_id: string;
  member_name: string;
  leave_type: 'vacation' | 'sick' | 'personal' | 'training' | 'other';
  /** The type in the caller's language (e.g. Vacation). */
  leave_type_label: string;
  start_date: string;
  end_date: string;
  is_full_day: boolean;
  start_time: string | null;
  end_time: string | null;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  /** The business user who approved it. */
  approved_by_id: string | null;
  approved_at: string | null;
}

export interface TimeOffRefIn {
  /** The time-off request's id. */
  id: string;
}

/** The caller's own time off: the member is the one linked to the caller's user. */
export interface TimeOffRequestIn {
  /** vacation, sick (sick leave), personal, training or other. */
  leave_type?: 'vacation' | 'sick' | 'personal' | 'training' | 'other';
  /** First day off (YYYY-MM-DD). */
  start_date: string;
  /** Last day off (YYYY-MM-DD), not before the first. */
  end_date: string;
  /** true = whole days; false = only the hours below, on each day. */
  is_full_day?: boolean;
  /** From what time (HH:MM), for a part-day absence. */
  start_time?: string | null;
  /** Until what time (HH:MM), for a part-day absence. */
  end_time?: string | null;
  /** Why (optional; private, only for managers and the person). */
  reason?: string;
  /** Notes (optional; private, only for managers and the person). */
  notes?: string;
}

export interface TodayIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, for the next pages. */
  offset?: number;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** STAFF-F03: the accounts a record can hang from, by the name the rest of the Hub calls each person. **How to call it:** ```js client.api.call('staff.account.list', {...}) ``` With an API key: `GET /staff/accounts` **In the manual:** - Link the record to an account of the business (`STAFF-F03`) */
    'staff.account.list': { input: AccountListIn; output: Page_AccountOut_ };
    /** Per day: the governing schedule, its shifts, the approved absences and what is left (STAFF-F16). It knows nothing about appointments: it answers «when could this person work»; the caller intersects it with the rest. ``schedule_id`` null means no schedule governs that day. **How to call it:** ```js client.api.call('staff.availability.for_member', {...}) ``` With an API key: `GET /staff/availability` **In the manual:** - Know when a professional can work (`STAFF-F16`) */
    'staff.availability.for_member': { input: AvailabilityIn; output: AvailabilityOut };
    /** The commission each professional earned in a period of business days: today by default, yesterday, this week, this month or two given days. Per person: what they sold (refunds and the vouchers they sold taken off, the value of the voucher sessions they did added), their rate and their commission, in cents, and the totals. Lists everyone who can earn a commission, also without sales, and whoever sold in the period though no longer active; whoever lacks the team's pay or the business's totals gets only their own line. Without Sales in the business, sales_available is false and nobody is listed. **How to call it:** ```js client.api.call('staff.commission.report', {...}) ``` With an API key: `GET /staff/commissions/report` **In the manual:** - Give each professional's rate and commission (`STAFF-F21`) */
    'staff.commission.report': { input: CommissionReportIn; output: CommissionReportOut };
    /** **How to call it:** ```js client.api.call('staff.commission.summary', {...}) ``` With an API key: `GET /staff/commissions` **In the manual:** - Give each professional's rate and commission (`STAFF-F21`) */
    'staff.commission.summary': { input: CommissionSummaryIn; output: Page_CommissionOut_ };
    /** STAFF-F07: tolerant per row, never silent; one «record created» per record that went in. **How to call it:** ```js client.api.call('staff.member.bulk_create', {...}) ``` With an API key: `POST /staff/members/bulk_create` **In the manual:** - Add several professionals at once (`STAFF-F07`) */
    'staff.member.bulk_create': { input: BulkCreateIn; output: BulkCreatedOut };
    /** Pay and HR notes of each record, with both ids a person's sales can carry (STAFF-F21). Same filters, sort and pages as the directory: a screen reads the pay of exactly the rows it shows. **How to call it:** ```js client.api.call('staff.member.compensation', {...}) ``` With an API key: `GET /staff/members/compensation` **In the manual:** - Give each professional's rate and commission (`STAFF-F21`) */
    'staff.member.compensation': { input: CompensationListIn; output: Page_CompensationOut_ };
    /** Adds a staff member (a person who works in the business). Their role is one of the business's active roles, which staff.role.list gives: with a role the business does not have it is refused and nothing is created. **How to call it:** ```js client.api.call('staff.member.create', {...}) ``` With an API key: `POST /staff/members` **In the manual:** - Add a professional (`STAFF-F01`) - Link the record to an account of the business (`STAFF-F03`) - Fill in the business's own fields on a record and search by them (`STAFF-F25`) */
    'staff.member.create': { input: MemberCreateIn; output: MemberDetailOut };
    /** **How to call it:** ```js client.api.call('staff.member.current', {}) ``` With an API key: `GET /staff/members/current` **In the manual:** - Attribute the check or a line to whoever serves (`SALE-F16`) */
    'staff.member.current': { input: Record<string, never>; output: CurrentMemberOut };
    /** STAFF-F05: refused when already inactive or with time off that has not ended yet. **How to call it:** ```js client.api.call('staff.member.deactivate', {...}) ``` With an API key: `POST /staff/members/deactivate` **In the manual:** - Deactivate a professional (`STAFF-F05`) */
    'staff.member.deactivate': { input: MemberRefIn; output: MemberDetailOut };
    /** **How to call it:** ```js client.api.call('staff.member.detail', {...}) ``` With an API key: `GET /staff/members/detail` **In the manual:** - Edit a professional's record (`STAFF-F02`) - Fill in the business's own fields on a record and search by them (`STAFF-F25`) */
    'staff.member.detail': { input: MemberDetailIn; output: MemberDetailOut };
    /** The directory with the old table's filters and sorts; its hourly rate only to whoever sees the pay (STAFF-F09). **How to call it:** ```js client.api.call('staff.member.list', {...}) ``` With an API key: `GET /staff/members` **In the manual:** - Add a professional (`STAFF-F01`) - Edit a professional's record (`STAFF-F02`) - Give the team to other apps (`STAFF-F09`) */
    'staff.member.list': { input: MemberListIn; output: Page_MemberRowOut_ };
    /** **How to call it:** ```js client.api.call('staff.member.mine', {}) ``` With an API key: `GET /staff/members/mine` **In the manual:** - See my own record and my time off (`STAFF-F08`) */
    'staff.member.mine': { input: Record<string, never>; output: MineOut };
    /** Head count by status, who is away today and how many requests wait (STAFF-F20, STAFF-F23). **How to call it:** ```js client.api.call('staff.member.stats', {}) ``` With an API key: `GET /staff/members/stats` **In the manual:** - See the figures of the staff and by role (`STAFF-F23`) */
    'staff.member.stats': { input: Record<string, never>; output: MemberStatsOut };
    /** STAFF-F06: the only road to ``terminated``; irreversible, and it frees the linked user. **How to call it:** ```js client.api.call('staff.member.terminate', {...}) ``` With an API key: `POST /staff/members/terminate` **In the manual:** - Terminate a professional (`STAFF-F06`) */
    'staff.member.terminate': { input: TerminateIn; output: TerminatedOut };
    /** STAFF-F02: only what was sent; ``null`` clears the role, the user and the hire date. **How to call it:** ```js client.api.call('staff.member.update', {...}) ``` With an API key: `POST /staff/members/update` **In the manual:** - Edit a professional's record (`STAFF-F02`) - Link the record to an account of the business (`STAFF-F03`) - Fill in the business's own fields on a record and search by them (`STAFF-F25`) */
    'staff.member.update': { input: MemberPatchIn; output: MemberDetailOut };
    /** **How to call it:** ```js client.api.call('staff.role.create', {...}) ``` With an API key: `POST /staff/roles` **In the manual:** - Create, edit and retire a role (`STAFF-F04`) */
    'staff.role.create': { input: RoleIn; output: RoleOut };
    /** **How to call it:** ```js client.api.call('staff.role.detail', {...}) ``` With an API key: `GET /staff/roles/detail` **In the manual:** - Add a professional (`STAFF-F01`) - Edit a professional's record (`STAFF-F02`) - Create, edit and retire a role (`STAFF-F04`) - Add several professionals at once (`STAFF-F07`) */
    'staff.role.detail': { input: ByIdIn; output: RoleOut };
    /** **How to call it:** ```js client.api.call('staff.role.list', {...}) ``` With an API key: `GET /staff/roles` **In the manual:** - Create, edit and retire a role (`STAFF-F04`) - See the figures of the staff and by role (`STAFF-F23`) */
    'staff.role.list': { input: RoleListIn; output: Page_RoleOut_ };
    /** Only the fields sent are changed; ``null`` leaves a field as it is. **How to call it:** ```js client.api.call('staff.role.update', {...}) ``` With an API key: `POST /staff/roles/update` **In the manual:** - Create, edit and retire a role (`STAFF-F04`) */
    'staff.role.update': { input: RolePatchIn; output: RoleOut };
    /** STAFF-F13: a new default schedule demotes the member's others in the same transaction. **How to call it:** ```js client.api.call('staff.schedule.create', {...}) ``` With an API key: `POST /staff/schedules` **In the manual:** - Create a professional's weekly schedule (`STAFF-F13`) */
    'staff.schedule.create': { input: ScheduleIn; output: ScheduleOut };
    /** STAFF-F15: deleting the default one does not make another one the default. **How to call it:** ```js client.api.call('staff.schedule.delete', {...}) ``` With an API key: `POST /staff/schedules/delete` **In the manual:** - Activate, deactivate or delete a schedule (`STAFF-F15`) */
    'staff.schedule.delete': { input: ScheduleRefIn; output: DeletedOut };
    /** **How to call it:** ```js client.api.call('staff.schedule.detail', {...}) ``` With an API key: `GET /staff/schedules/detail` **In the manual:** - Edit a schedule (`STAFF-F14`) - Activate, deactivate or delete a schedule (`STAFF-F15`) */
    'staff.schedule.detail': { input: ByIdIn; output: ScheduleDetailOut };
    /** A member's schedules, the default first, each with its week (STAFF-F13–F15). **How to call it:** ```js client.api.call('staff.schedule.list', {...}) ``` With an API key: `GET /staff/schedules` **In the manual:** - Create a professional's weekly schedule (`STAFF-F13`) - Edit a schedule (`STAFF-F14`) - Activate, deactivate or delete a schedule (`STAFF-F15`) */
    'staff.schedule.list': { input: ScheduleListIn; output: Page_ScheduleOut_ };
    /** STAFF-F15; no change, no event. **How to call it:** ```js client.api.call('staff.schedule.set_active', {...}) ``` With an API key: `POST /staff/schedules/set_active` **In the manual:** - Activate, deactivate or delete a schedule (`STAFF-F15`) */
    'staff.schedule.set_active': { input: SetActiveIn; output: ScheduleOut };
    /** STAFF-F14: what is not sent is kept, ``null`` clears a date, and the week is replaced. **How to call it:** ```js client.api.call('staff.schedule.update', {...}) ``` With an API key: `POST /staff/schedules/update` **In the manual:** - Edit a schedule (`STAFF-F14`) */
    'staff.schedule.update': { input: ScheduleUpdateIn; output: ScheduleOut };
    /** The saved settings, or the defaults while the business has saved none (STAFF-F22). **How to call it:** ```js client.api.call('staff.settings.get', {}) ``` With an API key: `GET /staff/settings` **In the manual:** - Change the Staff settings (`STAFF-F22`) */
    'staff.settings.get': { input: Record<string, never>; output: SettingsOut };
    /** STAFF-F22: the first save creates the row; hours are stored without seconds. The resulting day must be a schedule's day: a problem goes under the field that caused it (a start sent alone that falls after the saved end, under the start). **How to call it:** ```js client.api.call('staff.settings.update', {...}) ``` With an API key: `POST /staff/settings` **In the manual:** - Change the Staff settings (`STAFF-F22`) */
    'staff.settings.update': { input: SettingsIn; output: SettingsOut };
    /** STAFF-F18: refused over another approved absence of the same person; stamps who and when. **How to call it:** ```js client.api.call('staff.time_off.approve', {...}) ``` With an API key: `POST /staff/time_off/approve` **In the manual:** - Approve or reject time off (`STAFF-F18`) */
    'staff.time_off.approve': { input: TimeOffRefIn; output: TimeOffDetailOut };
    /** STAFF-F19: final; keeps who approved it. Judged on the locked row: a request approved while the employee was cancelling it is refused. **How to call it:** ```js client.api.call('staff.time_off.cancel', {...}) ``` With an API key: `POST /staff/time_off/cancel` **In the manual:** - Cancel time off (`STAFF-F19`) */
    'staff.time_off.cancel': { input: TimeOffRefIn; output: TimeOffDetailOut };
    /** STAFF-F17: for any record that is not terminated; never over another pending or approved one. **How to call it:** ```js client.api.call('staff.time_off.create', {...}) ``` With an API key: `POST /staff/time_off` **In the manual:** - Register time off (`STAFF-F17`) */
    'staff.time_off.create': { input: TimeOffIn; output: TimeOffDetailOut };
    /** Someone else's, to whoever reads only their own, is the same 404 as one that does not exist. **How to call it:** ```js client.api.call('staff.time_off.detail', {...}) ``` With an API key: `GET /staff/time_off/detail` **In the manual:** - See my own record and my time off (`STAFF-F08`) - Approve or reject time off (`STAFF-F18`) */
    'staff.time_off.detail': { input: ByIdIn; output: TimeOffDetailOut };
    /** **How to call it:** ```js client.api.call('staff.time_off.list', {...}) ``` With an API key: `GET /staff/time_off` **In the manual:** - Register time off (`STAFF-F17`) - Approve or reject time off (`STAFF-F18`) - Cancel time off (`STAFF-F19`) */
    'staff.time_off.list': { input: TimeOffListIn; output: Page_TimeOffOut_ };
    /** The caller's own time off; empty without a linked record (STAFF-F08). **How to call it:** ```js client.api.call('staff.time_off.mine', {...}) ``` With an API key: `GET /staff/time_off/mine` **In the manual:** - See my own record and my time off (`STAFF-F08`) */
    'staff.time_off.mine': { input: MyTimeOffIn; output: Page_TimeOffDetailOut_ };
    /** STAFF-F18. **How to call it:** ```js client.api.call('staff.time_off.reject', {...}) ``` With an API key: `POST /staff/time_off/reject` **In the manual:** - Approve or reject time off (`STAFF-F18`) */
    'staff.time_off.reject': { input: TimeOffRefIn; output: TimeOffDetailOut };
    /** STAFF-F24: the caller's own record, by their linked user. **How to call it:** ```js client.api.call('staff.time_off.request', {...}) ``` With an API key: `POST /staff/time_off/request` **In the manual:** - Ask for my own time off (`STAFF-F24`) */
    'staff.time_off.request': { input: TimeOffRequestIn; output: TimeOffDetailOut };
    /** Approved time off covering today: whole days first, then by name (STAFF-F20). **How to call it:** ```js client.api.call('staff.time_off.today', {...}) ``` With an API key: `GET /staff/time_off/today` **In the manual:** - See who is away today (`STAFF-F20`) */
    'staff.time_off.today': { input: TodayIn; output: Page_TimeOffOut_ };
  }
}
