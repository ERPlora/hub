// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface BreakIn {
  /** Id of the staff member to act on. Leave it and `member` empty to act on yourself (your own staff record); acting on someone else needs the permission to clock others. */
  member_id?: string | null;
  /** Name of the staff member to act on (first name, full name or part of it) when the id is not known. */
  member?: string | null;
}

export interface BreakOut {
  /** Id of the break. */
  id: string;
  /** When the break started (UTC). */
  started_at: string;
  /** When it ended (UTC); empty while it runs. */
  ended_at: string | null;
  /** Its length, up to now while it runs; 0 on a day waiting for review. */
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
  /** Id of the correction. */
  id: string;
  /** Id of the working day corrected. */
  record_id: string;
  /** The clock-in before the correction (UTC). */
  old_clock_in_at: string;
  /** The clock-out before it (UTC); empty if it was open. */
  old_clock_out_at: string | null;
  /** The status before it (see the working day's `status`). */
  old_status: 'open' | 'closed' | 'needs_review';
  /** The clock-in after the correction (UTC). */
  new_clock_in_at: string;
  /** The clock-out after it (UTC); empty reopens the day. */
  new_clock_out_at: string | null;
  /** The status after it: closed, or open when reopened. */
  new_status: 'open' | 'closed' | 'needs_review';
  /** Why it was corrected; the system's reasons read in the reader's language. */
  reason: string;
  /** Whether the system made it (a termination in Staff closed the day). */
  is_system: boolean;
  /** Who corrected it, the name as it was then; empty for the system. */
  created_by_name: string;
  /** When the correction was made (UTC). */
  created_at: string;
}

export interface CurrentOut {
  /** Your staff record; empty when your user is not linked to one. */
  member: MemberBriefOut | null;
  /** Your working day open now; a forgotten one waiting for review is not. */
  open: RecordOut | null;
  /** Today's totals, over every day clocked in today. */
  today: TodayOut;
  /** Your last ten working days, newest first. */
  recent: RecordOut[];
  /** The moment the totals are counted to (UTC). */
  as_of: string;
}

export interface ExportOut {
  /** File name, in the exporter's language. */
  filename: string;
  /** Always text/csv. */
  content_type: string;
  /** How many working days the file holds, the header row left out. */
  rows: number;
  /** The file's contents, CSV with a header row. */
  csv: string;
}

export interface MemberBriefOut {
  /** Id of the staff member (their Staff record). */
  id: string;
  /** Full name of the staff member, as Staff has it. */
  name: string;
}

export interface Page_CorrectionOut_ {
  /** The rows of this page. */
  rows: CorrectionOut[];
  /** Rows that match, over all pages. */
  total: number;
  /** How many rows a page holds, as asked. */
  limit: number;
  /** How many rows were skipped, as asked. */
  offset: number;
}

export interface Page_PersonOut_ {
  /** The rows of this page. */
  rows: PersonOut[];
  /** Rows that match, over all pages. */
  total: number;
  /** How many rows a page holds, as asked. */
  limit: number;
  /** How many rows were skipped, as asked. */
  offset: number;
}

export interface Page_PresenceOut_ {
  /** The rows of this page. */
  rows: PresenceOut[];
  /** Rows that match, over all pages. */
  total: number;
  /** How many rows a page holds, as asked. */
  limit: number;
  /** How many rows were skipped, as asked. */
  offset: number;
}

export interface Page_RecordOut_ {
  /** The rows of this page. */
  rows: RecordOut[];
  /** Rows that match, over all pages. */
  total: number;
  /** How many rows a page holds, as asked. */
  limit: number;
  /** How many rows were skipped, as asked. */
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
  /** Id of the staff member (their Staff record). */
  id: string;
  /** Full name of the staff member, as Staff has it. */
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
  /** Id of the open working day. */
  record_id: string;
  /** Id of the staff member (their Staff record). */
  member_id: string;
  /** Full name of the staff member, as Staff has it. */
  member_name: string;
  /** When they clocked in (UTC). */
  clock_in_at: string;
  /** Start of their running break (UTC); empty when working. */
  break_started_at: string | null;
  /** Device it was clocked in from: personal (one marked as someone's own phone) or shared (the counter POS, or any other). */
  source: 'shared' | 'personal';
}

export interface RecordDetailOut {
  /** Id of the working day. */
  id: string;
  /** Id of the staff member (their Staff record). */
  member_id: string;
  /** Full name of the staff member, as Staff has it. */
  member_name: string;
  /** The business day of the clock-in. */
  work_date: string;
  /** When it was clocked in (UTC). */
  clock_in_at: string;
  /** When it was clocked out (UTC); empty until then. */
  clock_out_at: string | null;
  /** open: clocked in and not out yet; closed: clocked out; needs_review: still open after the review hours (a forgotten clock-out), waiting for a correction. */
  status: 'open' | 'closed' | 'needs_review';
  /** Device it was clocked in from: personal (one marked as someone's own phone) or shared (the counter POS, or any other). */
  source: 'shared' | 'personal';
  /** Metres from the workplace at the clock-in, as the Hub measured them; empty without a position or a workplace set. */
  in_distance_m: number | null;
  /** Whether the clock-in was within the workplace radius; empty when no distance was measured. */
  in_within_radius: boolean | null;
  /** Metres from the workplace at the clock-out, as `in_distance_m`. */
  out_distance_m: number | null;
  /** Whether the clock-out was within the radius, as the clock-in. */
  out_within_radius: boolean | null;
  /** Both marks in the reader's words («Clocked in inside the radius»); empty without a location. */
  location: string;
  /** Internal note on the day, set only by the platform's support; usually empty. */
  note: string;
  /** How many breaks the day has, the running one included. */
  break_count: number;
  /** Seconds of break as of `as_of` (the running one included). */
  break_seconds: number;
  /** Seconds worked as of `as_of`, breaks taken off; empty for a day waiting for review. */
  worked_seconds: number | null;
  /** The same time worked as hours and minutes («7:35»); empty for a day waiting for review. */
  worked_time: string | null;
  /** Whole minutes of break as of `as_of`, the running one included. */
  break_minutes: number;
  /** Start of the break running now (UTC), if any. */
  break_started_at: string | null;
  /** How many times the day was corrected (see attendance.correction.list). */
  correction_count: number;
  /** The moment the durations are counted to (UTC). */
  as_of: string;
  /** The day as the screens name it, in the reader's language: the person and the business day («Ana López · Oct 6, 2026»). */
  name: string;
  /** Latitude of the clock-in (WGS-84), kept only when the business requires the location and the person clocked their own day from a personal device. */
  in_lat: number | null;
  /** Longitude of the clock-in, kept as `in_lat`. */
  in_lng: number | null;
  /** Accuracy of the clock-in position in metres, as the device said. */
  in_accuracy_m: number | null;
  /** Latitude of the clock-out, kept as `in_lat`. */
  out_lat: number | null;
  /** Longitude of the clock-out, kept as `in_lat`. */
  out_lng: number | null;
  /** Accuracy of the clock-out position in metres. */
  out_accuracy_m: number | null;
  /** Who clocked the day in: the person, or whoever clocked them. */
  created_by_name: string;
  /** When the day was created (UTC). */
  created_at: string;
  /** When the day last changed (UTC). */
  updated_at: string;
  /** The day's breaks, oldest first. */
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
  /** Id of the working day. */
  id: string;
  /** Id of the staff member (their Staff record). */
  member_id: string;
  /** Full name of the staff member, as Staff has it. */
  member_name: string;
  /** The business day of the clock-in. */
  work_date: string;
  /** When it was clocked in (UTC). */
  clock_in_at: string;
  /** When it was clocked out (UTC); empty until then. */
  clock_out_at: string | null;
  /** open: clocked in and not out yet; closed: clocked out; needs_review: still open after the review hours (a forgotten clock-out), waiting for a correction. */
  status: 'open' | 'closed' | 'needs_review';
  /** Device it was clocked in from: personal (one marked as someone's own phone) or shared (the counter POS, or any other). */
  source: 'shared' | 'personal';
  /** Metres from the workplace at the clock-in, as the Hub measured them; empty without a position or a workplace set. */
  in_distance_m: number | null;
  /** Whether the clock-in was within the workplace radius; empty when no distance was measured. */
  in_within_radius: boolean | null;
  /** Metres from the workplace at the clock-out, as `in_distance_m`. */
  out_distance_m: number | null;
  /** Whether the clock-out was within the radius, as the clock-in. */
  out_within_radius: boolean | null;
  /** Both marks in the reader's words («Clocked in inside the radius»); empty without a location. */
  location: string;
  /** Internal note on the day, set only by the platform's support; usually empty. */
  note: string;
  /** How many breaks the day has, the running one included. */
  break_count: number;
  /** Seconds of break as of `as_of` (the running one included). */
  break_seconds: number;
  /** Seconds worked as of `as_of`, breaks taken off; empty for a day waiting for review. */
  worked_seconds: number | null;
  /** The same time worked as hours and minutes («7:35»); empty for a day waiting for review. */
  worked_time: string | null;
  /** Whole minutes of break as of `as_of`, the running one included. */
  break_minutes: number;
  /** Start of the break running now (UTC), if any. */
  break_started_at: string | null;
  /** How many times the day was corrected (see attendance.correction.list). */
  correction_count: number;
  /** The moment the durations are counted to (UTC). */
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
  /** Whether a personal device must share its location and be within the radius to clock in. */
  require_location: boolean;
  /** The allowed distance from the workplace, in metres. */
  geofence_radius_m: 50 | 100 | 250 | 500 | 1000;
  /** Latitude of the workplace (WGS-84); empty until set. */
  workplace_lat: number | null;
  /** Longitude of the workplace; empty until set. */
  workplace_lng: number | null;
  /** After how many hours (1 to 24) a day still open is flagged for review. */
  auto_close_after_hours: number;
  /** Whether both workplace coordinates are set. */
  workplace_set: boolean;
  /** Whether the business saved them; until then, the defaults. */
  saved: boolean;
  /** When they were last saved (UTC); empty until then. */
  updated_at: string | null;
}

export interface TodayOut {
  /** Today's date on the business's calendar. */
  date: string;
  /** Seconds worked today, breaks taken off. */
  worked_seconds: number;
  /** Seconds of break today. */
  break_seconds: number;
  /** Which of today's totals is growing now; empty when clocked out. */
  running: 'work' | 'break' | null;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** Ends the running break of the caller, or of the person named, and they are back at work. Refused when no break is running. Clocking out also ends a running break, so this is only for returning to work. */
    'attendance.break.end': { input: BreakIn; output: RecordOut };
    /** Starts a break inside the open working day of the caller, or of the person named; the day stays open. Refused when the person is not clocked in, a break is already running or the day is past the review hours. To leave for the day, attendance.record.clock_out instead. */
    'attendance.break.start': { input: BreakIn; output: RecordOut };
    /** Lists the corrections of one working day, or of every day the caller may see: times and status before and after, the reason, who made it and when. Newest first. Without `record_id`, an employee gets those of their own days and whoever sees the team, everyone's. For the day itself, attendance.record.detail. */
    'attendance.correction.list': { input: CorrectionListIn; output: Page_CorrectionOut_ };
    /** One person of the time clock by their staff record's id: their name and the status of that record. Whoever clocks reads only their own; whoever sees the team, clocks others or corrects days reads anyone's. Unlike attendance.person.list, it needs no permission to see the team. */
    'attendance.person.detail': { input: PersonRefIn; output: PersonOut };
    /** Lists the people whose working days can be listed, with their staff record's status: every one not terminated, and the terminated ones that still have days. Searched by a piece of the name, in alphabetical order; only for whoever sees the team. Working days are kept four years. */
    'attendance.person.list': { input: PersonListIn; output: Page_PersonOut_ };
    /** Counts how many people are clocked in right now, those on a break included. A day left open past the review hours does not count, nor does a terminated person. For who they are, attendance.presence.list. */
    'attendance.presence.count': { input: Record<string, never>; output: PresenceCountOut };
    /** Lists who is clocked in right now, by name: since when, whether they are on a break and the device they clocked in from. A day left open past the review hours (a forgotten clock-out) does not count, nor does a terminated person. Only for whoever sees the team; for just how many, attendance.presence.count. */
    'attendance.presence.list': { input: PresenceListIn; output: Page_PresenceOut_ };
    /** Clocks in: opens a working day for the caller, or for the person named by id or name, at the server's time. Refused when the person already has an open day or an inactive staff record, or, clocking their own day from a personal device where the business requires the location, when the position is missing or outside the workplace radius. Clocking someone else needs the permission to clock others; a forgotten open day is flagged for review and does not block it. */
    'attendance.record.clock_in': { input: ClockInIn; output: RecordOut };
    /** Clocks out: closes the open working day of the caller, or of the person named, at the server's time, ending a running break. The position, when shared, is measured against the workplace but never blocks it. Refused when the person is not clocked in, or when their open day is past the review hours: a manager corrects that one. */
    'attendance.record.clock_out': { input: ClockOutIn; output: RecordOut };
    /** Corrects the clock-in and clock-out of a working day, with a mandatory reason that stays in the day's history. Without a clock-out the day is open again. Refused for a time in the future, hours that overlap another day of the same person, or a reopening that would leave them two open days. It rewrites the legal working-day record. */
    'attendance.record.correct': { input: CorrectIn; output: RecordOut };
    /** The caller's own working day today: whether they are clocked in or on a break and since when, and today's worked and break time. It also brings their staff record (empty when their user is linked to none) and their last ten working days. For anyone else's days, attendance.record.list. */
    'attendance.record.current': { input: Record<string, never>; output: CurrentOut };
    /** One working day by its id, with its breaks, where it was clocked from and who clocked it. Someone else's day only for whoever sees the team or corrects days. Its coordinates are there only when the business requires the location and the person clocked their own day from a personal device. */
    'attendance.record.detail': { input: RecordRefIn; output: RecordDetailOut };
    /** Exports the working days of a filter, every page of it, as a CSV file for the accountant or a labour inspection. It takes the filters of attendance.record.list, and an employee exports only their own days. One row per day: date, person, local clock-in and clock-out, break and worked minutes, status and whether each mark was within the radius. */
    'attendance.record.export': { input: RecordExportIn; output: ExportOut };
    /** Lists working days with their clock-in, clock-out, breaks, worked time and status, filtered by person, business dates and status. An employee only sees their own; `mine` keeps the caller's own for whoever sees the team. For one day with its breaks, attendance.record.detail; for the same filter as a CSV file, attendance.record.export. */
    'attendance.record.list': { input: RecordListIn; output: Page_RecordOut_ };
    /** Reads the time clock settings: the location rule for personal devices, the allowed radius, the workplace and the hours after which a forgotten day is flagged. Until the business saves its own it answers the defaults (no location required, 100 m, no workplace, 12 hours) with `saved` false. Anyone who clocks may read them; changing them is attendance.settings.update. */
    'attendance.settings.get': { input: Record<string, never>; output: SettingsOut };
    /** Changes the time clock settings, only the fields sent: the location rule for personal devices, the radius, the workplace and the review hours. A `null` leaves the location rule, the radius and the review hours as they are; a coordinate sent empty clears the workplace, whose two coordinates go together. Answers the settings as they are saved. */
    'attendance.settings.update': { input: SettingsIn; output: SettingsOut };
  }
}
