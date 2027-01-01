// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface BreakIn {
  /** Id of the staff member to act on. Leave it and `member` empty to act on yourself (your own staff record); acting on someone else needs the permission to clock others. */
  member_id?: string | null;
  /** Name of the staff member to act on (first name, full name or part of it) when the id is not known. */
  member?: string | null;
}

export interface BreakOut {
  id: string;
  started_at: string;
  ended_at: string | null;
  seconds: number;
}

/** Clock in. Whether the device is the counter POS or someone's own phone is not the caller's to declare: the Hub knows it from the session's device, as Settings › This device marks it shared or personal; one it does not know is the shared one. */
export interface ClockInIn {
  /** Id of the staff member to act on. Leave it and `member` empty to act on yourself (your own staff record); acting on someone else needs the permission to clock others. */
  member_id?: string | null;
  /** Name of the staff member to act on (first name, full name or part of it) when the id is not known. */
  member?: string | null;
  /** Latitude of the device at this moment (WGS-84), only when it shares its location. */
  lat?: number | null;
  /** Longitude of the device at this moment (WGS-84), only when it shares its location. */
  lng?: number | null;
  /** Accuracy of that position, in metres, as the device reports it. */
  accuracy_m?: number | null;
}

export interface ClockOutIn {
  /** Id of the staff member to act on. Leave it and `member` empty to act on yourself (your own staff record); acting on someone else needs the permission to clock others. */
  member_id?: string | null;
  /** Name of the staff member to act on (first name, full name or part of it) when the id is not known. */
  member?: string | null;
  /** Latitude of the device at this moment (WGS-84), only when it shares its location. */
  lat?: number | null;
  /** Longitude of the device at this moment (WGS-84), only when it shares its location. */
  lng?: number | null;
  /** Accuracy of that position, in metres, as the device reports it. */
  accuracy_m?: number | null;
}

export interface CorrectIn {
  /** Id of the working day to correct. */
  record_id: string;
  /** The right clock-in, ISO 8601. Without an offset it is the business's local time. */
  clock_in_at: string;
  /** The right clock-out, after the clock-in; empty to leave the day open again. */
  clock_out_at?: string | null;
  /** Why the day is corrected (3 to 500 characters). Mandatory: it stays in the day's history and is what an inspector reads. */
  reason: string;
}

export interface CorrectionListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, for the next pages. */
  offset?: number;
  /** Keep the corrections of this working day. */
  record_id?: string | null;
}

export interface CorrectionOut {
  id: string;
  record_id: string;
  old_clock_in_at: string;
  old_clock_out_at: string | null;
  old_status: 'open' | 'closed' | 'needs_review';
  new_clock_in_at: string;
  new_clock_out_at: string | null;
  new_status: 'open' | 'closed' | 'needs_review';
  reason: string;
  is_system: boolean;
  created_by_name: string;
  created_at: string;
}

export interface CurrentOut {
  /** Your staff record; empty when your user is not linked to one. */
  member: MemberBriefOut | null;
  open: RecordOut | null;
  today: TodayOut;
  recent: RecordOut[];
  as_of: string;
}

export interface ExportOut {
  filename: string;
  content_type: string;
  rows: number;
  /** The file's contents, CSV with a header row. */
  csv: string;
}

export interface MemberBriefOut {
  id: string;
  name: string;
}

export interface Page_CorrectionOut_ {
  rows: CorrectionOut[];
  /** Rows that match, over all pages. */
  total: number;
  limit: number;
  offset: number;
}

export interface Page_PersonOut_ {
  rows: PersonOut[];
  /** Rows that match, over all pages. */
  total: number;
  limit: number;
  offset: number;
}

export interface Page_PresenceOut_ {
  rows: PresenceOut[];
  /** Rows that match, over all pages. */
  total: number;
  limit: number;
  offset: number;
}

export interface Page_RecordOut_ {
  rows: RecordOut[];
  /** Rows that match, over all pages. */
  total: number;
  limit: number;
  offset: number;
}

export interface PersonListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, for the next pages. */
  offset?: number;
  /** Text to look for in the person's name. */
  search?: string | null;
}

export interface PersonOut {
  id: string;
  name: string;
  /** The staff record's status (active, inactive, on_leave, terminated). */
  status: 'active' | 'inactive' | 'on_leave' | 'terminated';
}

export interface PersonRefIn {
  /** Id of the staff member. */
  id: string;
}

export interface PresenceCountOut {
  /** How many people are clocked in right now, on a break too; a day waiting for review does not count. */
  count: number;
}

export interface PresenceListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, for the next pages. */
  offset?: number;
  /** Text to look for in the person's name. */
  search?: string | null;
}

export interface PresenceOut {
  record_id: string;
  member_id: string;
  member_name: string;
  clock_in_at: string;
  break_started_at: string | null;
  source: 'shared' | 'personal';
}

export interface RecordDetailOut {
  id: string;
  member_id: string;
  member_name: string;
  /** The business day of the clock-in. */
  work_date: string;
  clock_in_at: string;
  clock_out_at: string | null;
  status: 'open' | 'closed' | 'needs_review';
  source: 'shared' | 'personal';
  in_distance_m: number | null;
  in_within_radius: boolean | null;
  out_distance_m: number | null;
  out_within_radius: boolean | null;
  /** Both marks in the reader's words («Clocked in inside the radius»); empty without a location. */
  location: string;
  note: string;
  break_count: number;
  /** Seconds of break as of `as_of` (the running one included). */
  break_seconds: number;
  /** Seconds worked as of `as_of`, breaks taken off; empty for a day waiting for review. */
  worked_seconds: number | null;
  /** The same time worked as hours and minutes («7:35»); empty for a day waiting for review. */
  worked_time: string | null;
  /** Whole minutes of break as of `as_of`, the running one included. */
  break_minutes: number;
  /** Start of the break running now, if any. */
  break_started_at: string | null;
  correction_count: number;
  as_of: string;
  /** The day as the screens name it, in the reader's language: the person and the business day («Ana López · Oct 6, 2026»). */
  name: string;
  in_lat: number | null;
  in_lng: number | null;
  in_accuracy_m: number | null;
  out_lat: number | null;
  out_lng: number | null;
  out_accuracy_m: number | null;
  created_by_name: string;
  created_at: string;
  updated_at: string;
  breaks: BreakOut[];
}

export interface RecordExportIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, for the next pages. */
  offset?: number;
  /** Text to look for in the person's name. */
  search?: string | null;
  /** Keep the days of this staff member (by id). */
  member_id?: string | null;
  /** Keep the days of this staff member (by name). */
  member?: string | null;
  /** Keep only your own days. */
  mine?: boolean;
  /** Keep the days in this status: open, closed or needs_review (forgotten clock-out). */
  status?: 'open' | 'closed' | 'needs_review' | null;
  /** Keep the days from this business date on (YYYY-MM-DD). */
  date_from?: string | null;
  /** Keep the days up to this business date (YYYY-MM-DD). */
  date_to?: string | null;
  /** Column to sort by; a leading «-» sorts descending. */
  sort?: 'work_date' | '-work_date' | 'clock_in_at' | '-clock_in_at' | 'clock_out_at' | '-clock_out_at' | 'status' | '-status' | 'member_name' | '-member_name' | 'id' | '-id';
}

export interface RecordListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, for the next pages. */
  offset?: number;
  /** Text to look for in the person's name. */
  search?: string | null;
  /** Keep the days of this staff member (by id). */
  member_id?: string | null;
  /** Keep the days of this staff member (by name). */
  member?: string | null;
  /** Keep only your own days. */
  mine?: boolean;
  /** Keep the days in this status: open, closed or needs_review (forgotten clock-out). */
  status?: 'open' | 'closed' | 'needs_review' | null;
  /** Keep the days from this business date on (YYYY-MM-DD). */
  date_from?: string | null;
  /** Keep the days up to this business date (YYYY-MM-DD). */
  date_to?: string | null;
  /** Column to sort by; a leading «-» sorts descending. */
  sort?: 'work_date' | '-work_date' | 'clock_in_at' | '-clock_in_at' | 'clock_out_at' | '-clock_out_at' | 'status' | '-status' | 'member_name' | '-member_name' | 'id' | '-id';
}

export interface RecordOut {
  id: string;
  member_id: string;
  member_name: string;
  /** The business day of the clock-in. */
  work_date: string;
  clock_in_at: string;
  clock_out_at: string | null;
  status: 'open' | 'closed' | 'needs_review';
  source: 'shared' | 'personal';
  in_distance_m: number | null;
  in_within_radius: boolean | null;
  out_distance_m: number | null;
  out_within_radius: boolean | null;
  /** Both marks in the reader's words («Clocked in inside the radius»); empty without a location. */
  location: string;
  note: string;
  break_count: number;
  /** Seconds of break as of `as_of` (the running one included). */
  break_seconds: number;
  /** Seconds worked as of `as_of`, breaks taken off; empty for a day waiting for review. */
  worked_seconds: number | null;
  /** The same time worked as hours and minutes («7:35»); empty for a day waiting for review. */
  worked_time: string | null;
  /** Whole minutes of break as of `as_of`, the running one included. */
  break_minutes: number;
  /** Start of the break running now, if any. */
  break_started_at: string | null;
  correction_count: number;
  as_of: string;
}

export interface RecordRefIn {
  /** The working day's id. */
  id: string;
}

/** Only the fields sent change; a coordinate sent empty clears the workplace. */
export interface SettingsIn {
  /** Require the location when clocking in from a personal device (never on the counter POS). */
  require_location?: boolean | null;
  /** How far from the workplace a personal device may clock in: 50, 100, 250, 500 or 1000 m. */
  geofence_radius_m?: 50 | 100 | 250 | 500 | 1000 | null;
  /** Latitude of the workplace; empty to clear it. */
  workplace_lat?: number | null;
  /** Longitude of the workplace; empty to clear it. */
  workplace_lng?: number | null;
  /** A day still open after this many hours (1 to 24) is flagged for review. */
  auto_close_after_hours?: number | null;
}

export interface SettingsOut {
  require_location: boolean;
  geofence_radius_m: 50 | 100 | 250 | 500 | 1000;
  workplace_lat: number | null;
  workplace_lng: number | null;
  auto_close_after_hours: number;
  workplace_set: boolean;
  /** Whether the business saved them; until then, the defaults. */
  saved: boolean;
  updated_at: string | null;
}

export interface TodayOut {
  date: string;
  worked_seconds: number;
  break_seconds: number;
  /** Which of today's totals is growing now. */
  running: 'work' | 'break' | null;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** **How to call it:** ```js client.api.call('attendance.break.end', {...}) ``` With an API key: `POST /attendance/breaks/end` **In the manual:** - Take a break without leaving the working day (`ATTENDANCE-F02`) - Clock someone else in or out (`ATTENDANCE-F12`) */
    'attendance.break.end': { input: BreakIn; output: RecordOut };
    /** **How to call it:** ```js client.api.call('attendance.break.start', {...}) ``` With an API key: `POST /attendance/breaks/start` **In the manual:** - Take a break without leaving the working day (`ATTENDANCE-F02`) - Clock someone else in or out (`ATTENDANCE-F12`) */
    'attendance.break.start': { input: BreakIn; output: RecordOut };
    /** **How to call it:** ```js client.api.call('attendance.correction.list', {...}) ``` With an API key: `GET /attendance/corrections` **In the manual:** - See who changed a working day, when and why (`ATTENDANCE-F09`) */
    'attendance.correction.list': { input: CorrectionListIn; output: Page_CorrectionOut_ };
    /** One person of the time clock by id, as its filter of people names them: their name and the staff record's status. Whoever clocks reads their own; whoever sees the team, clocks others or corrects days, anyone's. **How to call it:** ```js client.api.call('attendance.person.detail', {...}) ``` With an API key: `GET /attendance/people/detail` **In the manual:** - Clock in on arrival and clock out on leaving (`ATTENDANCE-F01`) - Take a break without leaving the working day (`ATTENDANCE-F02`) - Clock someone else in or out (`ATTENDANCE-F12`) - Close the open working day of whoever is terminated (`ATTENDANCE-F13`) */
    'attendance.person.detail': { input: PersonRefIn; output: PersonOut };
    /** **How to call it:** ```js client.api.call('attendance.person.list', {...}) ``` With an API key: `GET /attendance/people` **In the manual:** - See the working days of the whole team (`ATTENDANCE-F07`) */
    'attendance.person.list': { input: PersonListIn; output: Page_PersonOut_ };
    /** **How to call it:** ```js client.api.call('attendance.presence.count', {}) ``` With an API key: `GET /attendance/presence/count` **In the manual:** - See who is clocked in now (`ATTENDANCE-F11`) */
    'attendance.presence.count': { input: Record<string, never>; output: PresenceCountOut };
    /** **How to call it:** ```js client.api.call('attendance.presence.list', {...}) ``` With an API key: `GET /attendance/presence` **In the manual:** - See who is clocked in now (`ATTENDANCE-F11`) */
    'attendance.presence.list': { input: PresenceListIn; output: Page_PresenceOut_ };
    /** Clock in. Whether the device is the counter POS or someone's own phone is not the caller's to declare: the Hub knows it from the session's device, as Settings › This device marks it shared or personal; one it does not know is the shared one. **How to call it:** ```js client.api.call('attendance.record.clock_in', {...}) ``` With an API key: `POST /attendance/clock_in` **In the manual:** - Clock in on arrival and clock out on leaving (`ATTENDANCE-F01`) - Clock in from a phone when the business asks for the location (`ATTENDANCE-F03`) - Clock someone else in or out (`ATTENDANCE-F12`) */
    'attendance.record.clock_in': { input: ClockInIn; output: RecordOut };
    /** **How to call it:** ```js client.api.call('attendance.record.clock_out', {...}) ``` With an API key: `POST /attendance/clock_out` **In the manual:** - Clock in on arrival and clock out on leaving (`ATTENDANCE-F01`) - Clock someone else in or out (`ATTENDANCE-F12`) */
    'attendance.record.clock_out': { input: ClockOutIn; output: RecordOut };
    /** **How to call it:** ```js client.api.call('attendance.record.correct', {...}) ``` With an API key: `POST /attendance/records/correct` **In the manual:** - Correct a wrongly clocked working day, with its reason (`ATTENDANCE-F08`) */
    'attendance.record.correct': { input: CorrectIn; output: RecordOut };
    /** The caller's working day today: their staff record, whether they are clocked in or on a break and since when, today's worked and break time and their last ten days. **How to call it:** ```js client.api.call('attendance.record.current', {}) ``` With an API key: `GET /attendance/current` **In the manual:** - Clock in on arrival and clock out on leaving (`ATTENDANCE-F01`) - Take a break without leaving the working day (`ATTENDANCE-F02`) */
    'attendance.record.current': { input: Record<string, never>; output: CurrentOut };
    /** **How to call it:** ```js client.api.call('attendance.record.detail', {...}) ``` With an API key: `GET /attendance/records/detail` **In the manual:** - See the working days of the whole team (`ATTENDANCE-F07`) - Correct a wrongly clocked working day, with its reason (`ATTENDANCE-F08`) */
    'attendance.record.detail': { input: RecordRefIn; output: RecordDetailOut };
    /** **How to call it:** ```js client.api.call('attendance.record.export', {...}) ``` With an API key: `GET /attendance/records/export` **In the manual:** - Export the month in CSV for the accountant or the Inspectorate (`ATTENDANCE-F10`) */
    'attendance.record.export': { input: RecordExportIn; output: ExportOut };
    /** Lists working days (clock-in, clock-out, breaks, worked time, status) with filters by person (id or name), dates and status, and «mine» for the caller's; an employee only sees their own. **How to call it:** ```js client.api.call('attendance.record.list', {...}) ``` With an API key: `GET /attendance/records` **In the manual:** - See my working days of the month and who corrected them (`ATTENDANCE-F06`) - See the working days of the whole team (`ATTENDANCE-F07`) */
    'attendance.record.list': { input: RecordListIn; output: Page_RecordOut_ };
    /** **How to call it:** ```js client.api.call('attendance.settings.get', {}) ``` With an API key: `GET /attendance/settings` **In the manual:** - Clock in from a phone when the business asks for the location (`ATTENDANCE-F03`) - Set the workplace location and when a forgotten working day is reviewed (`ATTENDANCE-F04`) */
    'attendance.settings.get': { input: Record<string, never>; output: SettingsOut };
    /** Only the fields sent change; a coordinate sent empty clears the workplace. **How to call it:** ```js client.api.call('attendance.settings.update', {...}) ``` With an API key: `POST /attendance/settings` **In the manual:** - Set the workplace location and when a forgotten working day is reviewed (`ATTENDANCE-F04`) */
    'attendance.settings.update': { input: SettingsIn; output: SettingsOut };
  }
}
