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
  /** true: the absence takes the whole day. */
  is_full_day: boolean;
  /** From what time a part-day absence runs (HH:MM:SS), in the business's local time. Null for a whole day. */
  start_time: string | null;
  /** Until what time a part-day absence runs (HH:MM:SS), in the business's local time. Null for a whole day. */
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
  /** The day (YYYY-MM-DD), in the business's calendar. */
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
  /** The staff member's id (their staff record). */
  member_id: string;
  /** One entry per day of the range, in order. */
  days: AvailabilityDayOut[];
}

export interface BulkCreateIn {
  /** The people to add, 1 to 100 rows; each one is born active. */
  members: BulkMemberIn[];
}

export interface BulkCreatedOut {
  /** The ids of the records created, in the order of their rows. */
  created: string[];
  /** The rows left out, each with its position and reason. */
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
  /** The record's id: the role's, the schedule's or the time-off request's, as the operation's name says. */
  id: string;
}

/** Who can earn a commission, with their rate. A sale names its professional by the record's id; what each one earned in a period is ``staff.commission.report``. */
export interface CommissionOut {
  /** The staff record's id. */
  id: string;
  /** The business user's id; null when the record has none. */
  user_id: string | null;
  /** First name and last name(s). */
  full_name: string;
  /** Id of the record's role; null when it has none. */
  role_id: string | null;
  /** Name of the record's role; null when it has none. */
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
  /** The period's first business day (YYYY-MM-DD). */
  date_from: string;
  /** The period's last business day (YYYY-MM-DD). */
  date_to: string;
  /** False when the business has no Sales: there is nothing to work a commission out from. */
  sales_available: boolean;
  /** Everyone who can earn a commission (active or on leave), also without sales, and whoever sold in the period though inactive or terminated, by name. */
  rows: CommissionReportRow[];
  /** What the rows sold, in cents, taxes included. */
  total_sold: number;
  /** The rows' commissions added up, in cents. */
  total_commission: number;
}

export interface CommissionReportRow {
  /** The staff record's id. */
  member_id: string;
  /** First name and last name(s). */
  full_name: string;
  /** Name of the record's role; null when it has none. */
  role_name: string | null;
  /** active or on_leave (who can earn a commission); inactive or terminated when they sold in the period. */
  status: 'active' | 'inactive' | 'on_leave' | 'terminated';
  /** Commission, in percent. */
  commission_rate: string;
  /** What they sold in the period, refunds and the vouchers they sold taken off and the value of the voucher sessions they did added, in cents of the business's currency, taxes included. */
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
  /** Keep the records in this status. active: works in the business; on_leave: away on leave for a while; inactive: deactivated, no longer bookable, with nothing deleted. */
  status?: 'active' | 'inactive' | 'on_leave' | null;
  /** Keep the records with this role (by id). */
  role_id?: string | null;
  /** Keep the records with this role (by its exact name). */
  role_name?: string | null;
  /** Keep only the bookable (true) or the not bookable (false). */
  is_bookable?: boolean | null;
  /** Keep the records hired on or after this date (YYYY-MM-DD). */
  hire_date_from?: string | null;
  /** Keep the records hired on or before this date (YYYY-MM-DD). */
  hire_date_to?: string | null;
  /** Keep the records with this colour (#RRGGBB). */
  color?: string | null;
  /** Keep the record linked to this business user. */
  user_id?: string | null;
  /** Column to sort by; a leading '-' sorts descending. */
  sort?: 'name' | '-name' | 'first_name' | '-first_name' | 'last_name' | '-last_name' | 'role_name' | '-role_name' | 'status' | '-status' | 'is_bookable' | '-is_bookable' | 'hire_date' | '-hire_date' | 'color' | '-color' | 'user_id' | '-user_id' | 'id' | '-id';
  /** Only this staff member, by id. */
  id?: string | null;
}

export interface CompensationOut {
  /** The staff member's id (their staff record). A sale names its professional by it. */
  id: string;
  /** The business user the record hangs from; null when none. */
  user_id: string | null;
  /** First name and last name(s). */
  full_name: string;
  /** Id of the record's role; null when it has none. */
  role_id: string | null;
  /** Name of the record's role; null when it has none. */
  role_name: string | null;
  /** active: works in the business; on_leave: away on leave for a while; inactive: deactivated, no longer bookable, with nothing deleted. */
  status: 'active' | 'inactive' | 'on_leave';
  /** Hourly rate in cents of the business's currency. */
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
  /** The staff member's id (their staff record). */
  id: string;
  /** First name and last name(s). */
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
  /** Start of the working day (HH:MM:SS), in the business's local time. */
  start_time: string;
  /** End of the working day (HH:MM:SS), in the business's local time. */
  end_time: string;
  /** Start of the break (HH:MM:SS), in the business's local time. Null without a break. */
  break_start: string | null;
  /** End of the break (HH:MM:SS), in the business's local time. Null without a break. */
  break_end: string | null;
}

export interface DeletedOut {
  /** The id of the record deleted. */
  id: string;
}

export interface IntervalOut {
  /** Start of the stretch (HH:MM:SS), in the business's local time. */
  start: string;
  /** End of the stretch (HH:MM:SS), in the business's local time. */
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
  /** Status the record is born with; active by default. active: works in the business; on_leave: away on leave for a while; inactive: deactivated, no longer bookable, with nothing deleted. */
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
  /** The staff member's id (their staff record). */
  id: string;
  /** First name. */
  first_name: string;
  /** Last name(s). */
  last_name: string;
  /** First name and last name(s). */
  full_name: string;
  /** Email address; empty for none, and null for whoever does not see the team's contact details. */
  email: string | null;
  /** Phone number, as written; empty for none, and null for whoever does not see the team's contact details. */
  phone: string | null;
  /** The business's own employee number; empty for none. */
  employee_number: string;
  /** Id of the record's role; null when it has none. */
  role_id: string | null;
  /** Name of the record's role; null when it has none. */
  role_name: string | null;
  /** The business user the record hangs from, if any. */
  user_id: string | null;
  /** active: works in the business; on_leave: away on leave for a while; inactive: deactivated, no longer bookable, with nothing deleted. */
  status: 'active' | 'inactive' | 'on_leave';
  /** Whether the person takes appointments. */
  is_bookable: boolean;
  /** Hire date (YYYY-MM-DD); null when not known. */
  hire_date: string | null;
  /** Colour of the person in the agenda, as #RRGGBB; empty for none. */
  color: string;
  /** Specialties, as free text. */
  specialties: string;
  /** Short biography. */
  bio: string;
  /** When the record was created (ISO 8601 date and time, with its time zone). */
  created_at: string;
  /** When the record last changed (ISO 8601 date and time, with its time zone). */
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
  /** Keep the records in this status. active: works in the business; on_leave: away on leave for a while; inactive: deactivated, no longer bookable, with nothing deleted. */
  status?: 'active' | 'inactive' | 'on_leave' | null;
  /** Keep the records with this role (by id). */
  role_id?: string | null;
  /** Keep the records with this role (by its exact name). */
  role_name?: string | null;
  /** Keep only the bookable (true) or the not bookable (false). */
  is_bookable?: boolean | null;
  /** Keep the records hired on or after this date (YYYY-MM-DD). */
  hire_date_from?: string | null;
  /** Keep the records hired on or before this date (YYYY-MM-DD). */
  hire_date_to?: string | null;
  /** Keep the records with this colour (#RRGGBB). */
  color?: string | null;
  /** Keep the record linked to this business user. */
  user_id?: string | null;
  /** Column to sort by; a leading '-' sorts descending. */
  sort?: 'name' | '-name' | 'first_name' | '-first_name' | 'last_name' | '-last_name' | 'role_name' | '-role_name' | 'status' | '-status' | 'is_bookable' | '-is_bookable' | 'hire_date' | '-hire_date' | 'color' | '-color' | 'user_id' | '-user_id' | 'id' | '-id';
}

export interface MemberMineOut {
  /** The staff member's id (their staff record). */
  id: string;
  /** First name. */
  first_name: string;
  /** Last name(s). */
  last_name: string;
  /** First name and last name(s). */
  full_name: string;
  /** Email address; empty for none. */
  email: string;
  /** Phone number, as written; empty for none. */
  phone: string;
  /** The business's own employee number; empty for none. */
  employee_number: string;
  /** Id of the record's role; null when it has none. */
  role_id: string | null;
  /** Name of the record's role; null when it has none. */
  role_name: string | null;
  /** The business user the record hangs from, if any. */
  user_id: string | null;
  /** active: works in the business; on_leave: away on leave for a while; inactive: deactivated, no longer bookable, with nothing deleted. */
  status: 'active' | 'inactive' | 'on_leave';
  /** Whether the person takes appointments. */
  is_bookable: boolean;
  /** Hire date (YYYY-MM-DD); null when not known. */
  hire_date: string | null;
  /** Colour of the person in the agenda, as #RRGGBB; empty for none. */
  color: string;
  /** Specialties, as free text. */
  specialties: string;
  /** Short biography. */
  bio: string;
  /** When the record was created (ISO 8601 date and time, with its time zone). */
  created_at: string;
  /** When the record last changed (ISO 8601 date and time, with its time zone). */
  updated_at: string;
  /** Hourly rate in cents of the business's currency. */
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
  /** New status; inactive is refused while the person has pending or approved time off that has not ended. active: works in the business; on_leave: away on leave for a while; inactive: deactivated, no longer bookable, with nothing deleted. */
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
  /** The staff member's id (their staff record). */
  id: string;
  /** First name. */
  first_name: string;
  /** Last name(s). */
  last_name: string;
  /** First name and last name(s). */
  full_name: string;
  /** Email address; empty for none, and null for whoever does not see the team's contact details. */
  email: string | null;
  /** Phone number, as written; empty for none, and null for whoever does not see the team's contact details. */
  phone: string | null;
  /** The business's own employee number; empty for none. */
  employee_number: string;
  /** Id of the record's role; null when it has none. */
  role_id: string | null;
  /** Name of the record's role; null when it has none. */
  role_name: string | null;
  /** The business user the record hangs from, if any. */
  user_id: string | null;
  /** active: works in the business; on_leave: away on leave for a while; inactive: deactivated, no longer bookable, with nothing deleted. */
  status: 'active' | 'inactive' | 'on_leave';
  /** Whether the person takes appointments. */
  is_bookable: boolean;
  /** Hire date (YYYY-MM-DD); null when not known. */
  hire_date: string | null;
  /** Colour of the person in the agenda, as #RRGGBB; empty for none. */
  color: string;
  /** Its value in each active custom field that has one, by the field's id. */
  field_values: Record<string, string>;
  /** Hourly rate in cents of the business's currency; only to whoever sees the pay. */
  hourly_rate: number | null;
}

export interface MemberStatsOut {
  /** Records that are not terminated. */
  total: number;
  /** Records in status active. */
  active: number;
  /** Records in status on_leave. */
  on_leave: number;
  /** Records in status inactive. */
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
  /** The rows of this page. */
  rows: AccountOut[];
  /** Rows that match, over all pages. */
  total: number;
  /** How many rows a page holds, as asked. */
  limit: number;
  /** How many rows come before this page. */
  offset: number;
}

export interface Page_CommissionOut_ {
  /** The rows of this page. */
  rows: CommissionOut[];
  /** Rows that match, over all pages. */
  total: number;
  /** How many rows a page holds, as asked. */
  limit: number;
  /** How many rows come before this page. */
  offset: number;
}

export interface Page_CompensationOut_ {
  /** The rows of this page. */
  rows: CompensationOut[];
  /** Rows that match, over all pages. */
  total: number;
  /** How many rows a page holds, as asked. */
  limit: number;
  /** How many rows come before this page. */
  offset: number;
}

export interface Page_MemberRowOut_ {
  /** The rows of this page. */
  rows: MemberRowOut[];
  /** Rows that match, over all pages. */
  total: number;
  /** How many rows a page holds, as asked. */
  limit: number;
  /** How many rows come before this page. */
  offset: number;
}

export interface Page_RoleOut_ {
  /** The rows of this page. */
  rows: RoleOut[];
  /** Rows that match, over all pages. */
  total: number;
  /** How many rows a page holds, as asked. */
  limit: number;
  /** How many rows come before this page. */
  offset: number;
}

export interface Page_ScheduleOut_ {
  /** The rows of this page. */
  rows: ScheduleOut[];
  /** Rows that match, over all pages. */
  total: number;
  /** How many rows a page holds, as asked. */
  limit: number;
  /** How many rows come before this page. */
  offset: number;
}

export interface Page_TimeOffDetailOut_ {
  /** The rows of this page. */
  rows: TimeOffDetailOut[];
  /** Rows that match, over all pages. */
  total: number;
  /** How many rows a page holds, as asked. */
  limit: number;
  /** How many rows come before this page. */
  offset: number;
}

export interface Page_TimeOffOut_ {
  /** The rows of this page. */
  rows: TimeOffOut[];
  /** Rows that match, over all pages. */
  total: number;
  /** How many rows a page holds, as asked. */
  limit: number;
  /** How many rows come before this page. */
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
  /** The role's id. */
  id: string;
  /** Name of the role. */
  name: string;
  /** What the role does; empty for none. */
  description: string;
  /** Colour as #RRGGBB; empty for none. */
  color: string;
  /** Position among the roles (0 first). */
  order: number;
  /** false when the role is retired: it is no longer offered. */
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
  /** The schedule's id. */
  id: string;
  /** The id of the staff member it belongs to. */
  member_id: string;
  /** Name of the schedule. */
  name: string;
  /** Whether it is the person's usual schedule (only one is). */
  is_default: boolean;
  /** First day it applies (YYYY-MM-DD); null = always. */
  effective_from: string | null;
  /** Last day it applies (YYYY-MM-DD); null = no end. */
  effective_until: string | null;
  /** false: it never governs a day's availability. */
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
  /** The schedule's id. */
  id: string;
  /** The id of the staff member it belongs to. */
  member_id: string;
  /** Name of the schedule. */
  name: string;
  /** Whether it is the person's usual schedule (only one is). */
  is_default: boolean;
  /** First day it applies (YYYY-MM-DD); null = always. */
  effective_from: string | null;
  /** Last day it applies (YYYY-MM-DD); null = no end. */
  effective_until: string | null;
  /** false: it never governs a day's availability. */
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
  /** First day it applies (YYYY-MM-DD); null = always. */
  effective_from?: string | null;
  /** Last day it applies (YYYY-MM-DD); null = no end. */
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
  /** Working day starts (HH:MM), in the business's local time. */
  default_work_start: string;
  /** Working day ends (HH:MM), in the business's local time. */
  default_work_end: string;
  /** Break duration, in minutes. */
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
  /** The staff member's id (their staff record). */
  id: string;
  /** Their last working day (YYYY-MM-DD), in the business's calendar. */
  termination_date: string;
}

export interface TimeOffDetailOut {
  /** The time-off request's id. */
  id: string;
  /** The id of the staff member who is away. */
  member_id: string;
  /** Their first name and last name(s). */
  member_name: string;
  /** vacation, sick (sick leave), personal, training or other. */
  leave_type: 'vacation' | 'sick' | 'personal' | 'training' | 'other';
  /** The type in the caller's language (e.g. Vacation). */
  leave_type_label: string;
  /** First day off (YYYY-MM-DD). */
  start_date: string;
  /** Last day off (YYYY-MM-DD). */
  end_date: string;
  /** true: whole days; false: only the hours below, on each day. */
  is_full_day: boolean;
  /** From what time, on each day (HH:MM:SS), in the business's local time. Null for whole days. */
  start_time: string | null;
  /** Until what time, on each day (HH:MM:SS), in the business's local time. Null for whole days. */
  end_time: string | null;
  /** pending: waits for an answer; approved: its hours leave the availability; rejected; cancelled: withdrawn, for good. */
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  /** The business user who approved it. */
  approved_by_id: string | null;
  /** When it was approved (ISO 8601 date and time, with its time zone). Null when it never was. */
  approved_at: string | null;
  /** Why; private, only for managers and the person. */
  reason: string;
  /** Notes; private, only for managers and the person. */
  notes: string;
  /** Name of the business user who approved it; null when nobody did. */
  approved_by_name: string | null;
  /** When it was asked for (ISO 8601 date and time, with its time zone). */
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
  /** Only this staff member's time off, by their id. */
  member_id?: string | null;
  /** Only the time off in this status. pending: waits for an answer; approved: its hours leave the availability; rejected; cancelled: withdrawn, for good. */
  status?: 'pending' | 'approved' | 'rejected' | 'cancelled' | null;
  /** Only the time off of this type: vacation, sick (sick leave), personal, training or other. */
  leave_type?: 'vacation' | 'sick' | 'personal' | 'training' | 'other' | null;
  /** Only whole days (true) or only part days (false). */
  is_full_day?: boolean | null;
  /** Only the time off approved by this business user. */
  approved_by_id?: string | null;
  /** Only the time off that reaches this day or later (YYYY-MM-DD). */
  date_from?: string | null;
  /** Only the time off that starts on this day or earlier (YYYY-MM-DD). */
  date_to?: string | null;
  /** Only the time off starting on or after this day (YYYY-MM-DD). */
  start_date_from?: string | null;
  /** Only the time off starting on or before this day (YYYY-MM-DD). */
  start_date_to?: string | null;
  /** Only the time off ending on or after this day (YYYY-MM-DD). */
  end_date_from?: string | null;
  /** Only the time off ending on or before this day (YYYY-MM-DD). */
  end_date_to?: string | null;
  /** Column to sort by; a leading '-' sorts descending. */
  sort?: 'start_date' | '-start_date' | 'end_date' | '-end_date' | 'member_name' | '-member_name' | 'leave_type' | '-leave_type' | 'status' | '-status' | 'is_full_day' | '-is_full_day' | 'approved_at' | '-approved_at' | 'id' | '-id';
}

export interface TimeOffOut {
  /** The time-off request's id. */
  id: string;
  /** The id of the staff member who is away. */
  member_id: string;
  /** Their first name and last name(s). */
  member_name: string;
  /** vacation, sick (sick leave), personal, training or other. */
  leave_type: 'vacation' | 'sick' | 'personal' | 'training' | 'other';
  /** The type in the caller's language (e.g. Vacation). */
  leave_type_label: string;
  /** First day off (YYYY-MM-DD). */
  start_date: string;
  /** Last day off (YYYY-MM-DD). */
  end_date: string;
  /** true: whole days; false: only the hours below, on each day. */
  is_full_day: boolean;
  /** From what time, on each day (HH:MM:SS), in the business's local time. Null for whole days. */
  start_time: string | null;
  /** Until what time, on each day (HH:MM:SS), in the business's local time. Null for whole days. */
  end_time: string | null;
  /** pending: waits for an answer; approved: its hours leave the availability; rejected; cancelled: withdrawn, for good. */
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  /** The business user who approved it. */
  approved_by_id: string | null;
  /** When it was approved (ISO 8601 date and time, with its time zone). Null when it never was. */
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
    /** Lists the user accounts with access to this business that a staff record can be linked to, each by the name the rest of the Hub shows for that person. Accounts that have not signed in to the business yet are listed too. The user_id of each is what staff.member.create and staff.member.update take; the search looks into the name and the email. */
    'staff.account.list': { input: AccountListIn; output: Page_AccountOut_ };
    /** Returns, day by day over a date range, when one staff member can work: the shifts of the schedule that governs each day minus their approved time off. It knows nothing about appointments: whoever books intersects it with them. A day no active schedule governs has schedule_id null and no shifts. At most 731 days per call. */
    'staff.availability.for_member': { input: AvailabilityIn; output: AvailabilityOut };
    /** Works out the commission each professional earned in a period of business days, with what they sold, their rate and the totals, in cents. The period is today by default, yesterday, this week, this month or two chosen days. What they sold is their sales with taxes, refunds and the vouchers they sold taken off, plus the value of the voucher sessions they did; each commission is rounded half up once per person. Everyone who can earn a commission is listed, also without sales, and so is whoever sold in the period though no longer active; a sale with no professional counts for nobody. Whoever may not see the team's pay gets only their own line. Without Sales in the business, sales_available is false and nobody is listed. */
    'staff.commission.report': { input: CommissionReportIn; output: CommissionReportOut };
    /** Lists the commission rate of each staff member who can earn one (active or on leave), with their record id and the id of the user their record is linked to. The search looks into the name. What each one earned in a period is staff.commission.report. */
    'staff.commission.summary': { input: CommissionSummaryIn; output: Page_CommissionOut_ };
    /** Adds several staff members at once (1 to 100 rows), each one active; a row with a problem is skipped with its reason and the rest go in. A row is skipped for a blank name, an invalid email or hire date, a negative hourly rate or a role the business does not have. An hourly rate above 0 in any row needs permission to see the team's pay. One person with every detail is staff.member.create. */
    'staff.member.bulk_create': { input: BulkCreateIn; output: BulkCreatedOut };
    /** Lists the pay of the staff members: hourly rate, commission rate and private HR notes, with the record id and the user id a person's sales can carry. It takes the same filters, sort and pages as staff.member.list, so a screen reads the pay of exactly the rows it shows; id narrows it to one person. */
    'staff.member.compensation': { input: CompensationListIn; output: Page_CompensationOut_ };
    /** Adds one staff member, a person who works in the business, active unless another status is sent, with the values of its custom fields. Their role is one of the business's active roles, from staff.role.list. A role the business does not have, or an account without access to the business or already linked to another record, is refused and nothing is created. The hourly rate, the commission and the HR notes need permission to see the team's pay. The same attempt_key sent again returns the record it created. Several people at once is staff.member.bulk_create. */
    'staff.member.create': { input: MemberCreateIn; output: MemberDetailOut };
    /** Returns the id and the name of the staff record linked to the signed-in user, or null without one; never their pay or contact details. It needs no Staff permission, so a cashier who does not see the team still sells under her own name. The whole record with its pay is staff.member.mine. */
    'staff.member.current': { input: Record<string, never>; output: CurrentMemberOut };
    /** Deactivates one staff member, named by id or by name, without deleting anything: their status becomes inactive and they stop taking appointments. Refused when they are already inactive or have pending or approved time off that has not ended. It is for a stretch away from the business; leaving it for good is staff.member.terminate. */
    'staff.member.deactivate': { input: MemberRefIn; output: MemberDetailOut };
    /** Returns one staff member's record, named by id or by name, never with their pay. It has their contact details, role, status, whether they take appointments, hire date, specialties, biography and custom fields. The email and phone come only to whoever may see the team's contact details, and the custom fields only to whoever manages the records. The pay is staff.member.compensation. */
    'staff.member.detail': { input: MemberDetailIn; output: MemberDetailOut };
    /** Lists the staff members (the team directory) with their status, role and contact details, filtered (also by custom fields) and sorted, in pages of up to 100. The hourly rate comes only to whoever may see the team's pay, and the email and phone only to whoever may see the team's contact details. Terminated records are never listed; the pay sheet is staff.member.compensation. */
    'staff.member.list': { input: MemberListIn; output: Page_MemberRowOut_ };
    /** Returns the signed-in user's own staff record, with their own contact details, hourly rate and commission; member is null when the user has no record. The team's records are staff.member.detail; the id and name alone, staff.member.current. */
    'staff.member.mine': { input: Record<string, never>; output: MineOut };
    /** Counts the team: staff members by status, how many are away today on approved time off and how many time-off requests wait for an answer. Terminated records are not counted. */
    'staff.member.stats': { input: Record<string, never>; output: MemberStatsOut };
    /** Ends a staff member's job for good, named by id or by name, and frees their linked user. It stamps their last day (today by default, never a later day) and the reason. It cannot be undone: the record leaves the team and stops taking appointments. A stretch away from the business is staff.member.deactivate. */
    'staff.member.terminate': { input: TerminateIn; output: TerminatedOut };
    /** Changes the details of one staff member, or the values of its custom fields, named by id or by name; only the fields sent change. null clears the role, the linked user and the hire date. A role the business does not have, or an account without access or already linked to another record, is refused; the pay needs permission to see the team's pay, and the status inactive is refused while they have time off that has not ended. */
    'staff.member.update': { input: MemberPatchIn; output: MemberDetailOut };
    /** Creates a role of the business: a label such as stylist or waiter that groups the staff and grants no permission. Its name is unique in the business: a name another role has is refused. */
    'staff.role.create': { input: RoleIn; output: RoleOut };
    /** Returns one role by its id, also a retired one: its name, description, colour, position and how many active people hold it. A role is found by its name with staff.role.list. */
    'staff.role.detail': { input: ByIdIn; output: RoleOut };
    /** Lists the roles of the business (labels such as stylist or waiter; they grant no permission) with how many active people hold each, filtered and sorted. Active and retired roles are listed unless is_active picks one of them. */
    'staff.role.list': { input: RoleListIn; output: Page_RoleOut_ };
    /** Changes one role, named by its id: its name, description, colour or position; is_active false retires it so it is no longer offered and true brings it back. Only the fields sent change; null leaves a field as it is. A name another role has is refused. */
    'staff.role.update': { input: RolePatchIn; output: RoleOut };
    /** Creates a weekly work schedule for one staff member, named by id or by name, with the hours and break of each working day. A day sent without hours takes the business's default working day. A new usual (default) schedule makes the person's other schedules non-default. The same attempt_key sent again returns the schedule it created. */
    'staff.schedule.create': { input: ScheduleIn; output: ScheduleOut };
    /** Deletes one work schedule, named by its id, with its working hours: they stop counting for availability. Deleting the usual (default) schedule does not make another one the default. */
    'staff.schedule.delete': { input: ScheduleRefIn; output: DeletedOut };
    /** Returns one work schedule by its id: whose it is, its validity, whether it is active and the usual one, and its working hours and break for every weekday. A person's schedules are listed by staff.schedule.list. */
    'staff.schedule.detail': { input: ByIdIn; output: ScheduleDetailOut };
    /** Lists the work schedules of one staff member, named by id or by name, the usual (default) one first, each with its working hours and break for every weekday. */
    'staff.schedule.list': { input: ScheduleListIn; output: Page_ScheduleOut_ };
    /** Activates or deactivates one work schedule, named by its id, without deleting it; an inactive schedule never governs a day's availability. Sending the state it already has changes nothing. */
    'staff.schedule.set_active': { input: SetActiveIn; output: ScheduleOut };
    /** Edits one work schedule, named by its id: its name, its validity and whether it is the usual one, and replaces its whole week of working hours. A field not sent keeps its value and null clears a validity date; the week is always sent whole. Making it the usual schedule makes the person's others non-default. */
    'staff.schedule.update': { input: ScheduleUpdateIn; output: ScheduleOut };
    /** Returns the default working day that a new schedule proposes: its start and end time (HH:MM) and its break in minutes. While the business has saved none, the defaults. */
    'staff.settings.get': { input: Record<string, never>; output: SettingsOut };
    /** Changes the default working day that a new schedule proposes (start, end and break); only the fields sent change. The resulting day must still hold: the start before the end and the break shorter than the day. A problem is reported under the field that caused it, also when it clashes with a saved value. */
    'staff.settings.update': { input: SettingsIn; output: SettingsOut };
    /** Approves one pending time-off request, named by its id, and records who approved it and when: its hours leave the person's availability. Refused when it is no longer pending or overlaps another approved absence of the same person. */
    'staff.time_off.approve': { input: TimeOffRefIn; output: TimeOffDetailOut };
    /** Cancels one pending or approved time-off request, named by its id; it is final and keeps who approved it. Without permission to manage time off, a person may only withdraw their own pending request, so one approved while they were withdrawing it is refused. */
    'staff.time_off.cancel': { input: TimeOffRefIn; output: TimeOffDetailOut };
    /** Registers a time-off request for one staff member, named by id or by name; it starts pending. Its type is vacation, sick leave, personal, training or other, as whole days or the same hours on each day. Refused for a terminated record and over another pending or approved absence of the same person. The signed-in user's own request is staff.time_off.request. */
    'staff.time_off.create': { input: TimeOffIn; output: TimeOffDetailOut };
    /** Returns one time-off request by its id, with its reason, notes and who approved it. Whoever may see only their own time off gets not found for someone else's, as for one that does not exist. */
    'staff.time_off.detail': { input: ByIdIn; output: TimeOffDetailOut };
    /** Lists the staff's time-off requests, without their reason, filtered by person, status, type or dates. Sorted and in pages of up to 100; the latest start first by default. Who is away today is staff.time_off.today; the signed-in user's own requests, staff.time_off.mine. */
    'staff.time_off.list': { input: TimeOffListIn; output: Page_TimeOffOut_ };
    /** Lists the signed-in user's own time-off requests, the latest start first, with the reason, notes and approver of each; empty when the user has no staff record. */
    'staff.time_off.mine': { input: MyTimeOffIn; output: Page_TimeOffDetailOut_ };
    /** Rejects one pending time-off request, named by its id. Refused when it is no longer pending. */
    'staff.time_off.reject': { input: TimeOffRefIn; output: TimeOffDetailOut };
    /** Asks for time off for the signed-in user, on their own staff record: whole days or the same hours on each day; it starts pending. Refused when the user has no staff record, and over another pending or approved absence of theirs. Someone else's is staff.time_off.create. */
    'staff.time_off.request': { input: TimeOffRequestIn; output: TimeOffDetailOut };
    /** Lists the approved time off covering today in the business's calendar, that is who is away today: whole days first, then by name. */
    'staff.time_off.today': { input: TodayIn; output: Page_TimeOffOut_ };
  }
}
