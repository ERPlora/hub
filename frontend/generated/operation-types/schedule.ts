// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface BulkCreatedOut {
  /** The ids of the special days created, in the order sent. */
  created: string[];
  /** The days that were not created, with their reason. */
  skipped: BulkSkippedOut[];
}

export interface BulkSkippedOut {
  /** Position of the day in the list sent, from 0. */
  index: number;
  /** The date of the day skipped, YYYY-MM-DD. */
  date: string;
  /** Why it was skipped: already_exists (another special day has that date) or invalid_hours (its intervals break a rule: an open day without intervals, overlapping or empty ones, more than 12). */
  code: 'already_exists' | 'invalid_hours';
  /** The reason, in the reader's language. */
  message: string;
}

export interface BulkSpecialDayIn {
  /** The special days to create, 1 to 366, each as schedule.special_day.create takes one. */
  special_days: SpecialDayFields[];
}

export interface ByIdIn {
  /** The id of the record to read (the special day or the temporary change the operation names), as its list returns it. */
  id: string;
}

export interface DayHoursOut {
  /** The day, YYYY-MM-DD, on the business's calendar. */
  date: string;
  /** Which rule governs the day: special_day, override (a temporary change), weekly (the usual week) or none (nothing configured: closed). */
  source: 'special_day' | 'override' | 'weekly' | 'none';
  /** The id of the special day, temporary change or weekday row that governs the day; null with none. */
  rule_id: string | null;
  /** The special day's name or the change's reason; empty for the week. */
  name: string;
  /** True: closed all day. */
  is_closed: boolean;
  /** The day's opening intervals under its rule, sorted by opening time; empty when closed. */
  intervals: IntervalOut[];
  /** The intervals as wall-clock date and time; a booking fits inside one. */
  spans: SpanOut[];
}

export interface DeletedOut {
  /** The id of the record deleted. */
  id: string;
}

export interface HoursRangeIn {
  /** First day, YYYY-MM-DD, on the business's calendar (between 1900 and 2200). */
  date_from: string;
  /** Last day, YYYY-MM-DD (included), at most 365 days after the first; empty = the first day alone. */
  date_to?: string | null;
}

export interface HoursRangeOut {
  /** The business's time zone (IANA name, such as Europe/Madrid): the clock every date and hour here is read on. */
  timezone: string;
  /** One entry per day of the range, in date order. */
  days: DayHoursOut[];
}

export interface IntervalIn {
  /** Opening time, HH:MM on the business's clock. */
  open_time: string;
  /** Closing time, HH:MM. Earlier than (or equal to) the opening crosses midnight (22:00–02:00); 00:00–00:00 is open 24 hours. */
  close_time: string;
}

export interface IntervalOut {
  /** Opening time on the business's clock, HH:MM:SS. */
  open_time: string;
  /** Closing time, HH:MM:SS; at or before the opening it crosses midnight. */
  close_time: string;
}

export interface IsOpenIn {
  /** The moment: an instant with its offset (2026-08-18T08:00:00Z), converted to the business's clock; or the shop's own wall clock without offset (2026-08-18T10:00 — «tomorrow at ten» is written so). Empty: now. Between 1900 and 2200. */
  when?: string | null;
}

export interface IsOpenOut {
  /** True: the business is open at that moment. */
  is_open: boolean;
  /** Why, as a stable code the caller phrases in its own language: exception_closed (a special day or a temporary change closes the whole day), exception_hours (one sets other hours that day; is_open says whether the moment is inside them), open_interval (inside an interval of the usual week), closed_today (the usual week closes that day), overnight_open (inside the eve's interval that runs past midnight), outside_hours (the usual week opens that day, but not at that moment) or no_hours (nothing configured: not open). */
  code: 'exception_closed' | 'exception_hours' | 'open_interval' | 'closed_today' | 'overnight_open' | 'outside_hours' | 'no_hours';
  /** Which rule decided: special_day, override (a temporary change), weekly (the usual week) or none. */
  source: 'special_day' | 'override' | 'weekly' | 'none';
  /** The id of the special day, temporary change or weekday row that decided (null with no rule). */
  rule_id: string | null;
  /** Every opening interval of that day under the rule that decided, HH:MM–HH:MM; with overnight_open, the interval of the day before that is still running. */
  intervals: string[];
  /** The business's time zone (IANA name, such as Europe/Madrid): the clock every date and hour here is read on. */
  timezone: string;
  /** The business's date of the moment, YYYY-MM-DD. */
  today: string;
  /** The business's time of the moment, HH:MM. */
  current_time: string;
  /** The name of the special day or the reason of the change that decided; null for the usual week. */
  reason: string | null;
}

export interface OverrideIn {
  /** First day it applies, YYYY-MM-DD (included). */
  start_date: string;
  /** Last day it applies, YYYY-MM-DD (included); the same date for one day. */
  end_date: string;
  /** Why (Holidays, Summer hours, Works). */
  reason: string;
  /** True: closed all day (its intervals are ignored). False: open in its intervals. Closed by default. */
  is_closed?: boolean;
  /** The opening intervals, one per stretch (a split shift is two: 10:00–14:00 and 17:00–20:00); at most 12, in any order. Required when it is open. */
  intervals?: IntervalIn[];
}

export interface OverrideListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, for the next pages. */
  offset?: number;
  /** Free text to search. Reason. */
  search?: string | null;
  /** Only the changes starting on or after this date, YYYY-MM-DD. */
  start_from?: string | null;
  /** Only the changes starting on or before this date, YYYY-MM-DD. */
  start_to?: string | null;
  /** Only the changes ending on or after this date, YYYY-MM-DD (today: the ones not over yet). */
  end_from?: string | null;
  /** Only the changes ending on or before this date, YYYY-MM-DD. */
  end_to?: string | null;
  /** Only the changes whose reason contains this. */
  reason?: string | null;
  /** True: only the closed ones; false: only the open ones. */
  is_closed?: boolean | null;
  /** Column to sort by; ties keep a stable order by id. */
  sort?: 'start_date' | 'end_date' | 'reason' | 'is_closed' | 'id';
  /** Sort direction: asc or desc. */
  dir?: 'asc' | 'desc';
}

export interface OverrideOut {
  /** The id of the temporary change. */
  id: string;
  /** First day it applies, YYYY-MM-DD (included). */
  start_date: string;
  /** Last day it applies, YYYY-MM-DD (included). */
  end_date: string;
  /** Why, as the business wrote it. */
  reason: string;
  /** True: closed every day of the range. False: open in its intervals every day. */
  is_closed: boolean;
  /** The opening intervals of each day of the range, sorted by opening time; empty when closed. */
  intervals: IntervalOut[];
}

/** Only what is sent changes; sent intervals replace them all. */
export interface OverridePatchIn {
  /** The id of the temporary change; or say it by reason or date in override. */
  id?: string | null;
  /** The temporary change by its reason (Summer hours) or a date it covers (YYYY-MM-DD), when the id is not given. */
  override?: string | null;
  /** The new first day, YYYY-MM-DD. */
  start_date?: string | null;
  /** The new last day, YYYY-MM-DD; not before the first. */
  end_date?: string | null;
  /** The new reason. */
  reason?: string | null;
  /** True: closed all day (its intervals are ignored). False: open in its intervals. Sending intervals without it opens a closed change. */
  is_closed?: boolean | null;
  /** The opening intervals, one per stretch (a split shift is two: 10:00–14:00 and 17:00–20:00); at most 12, in any order. Required when it is open. They replace all the ones it had. */
  intervals?: IntervalIn[] | null;
}

export interface OverrideRefIn {
  /** The id of the temporary change; or say it by reason or date in override. */
  id?: string | null;
  /** The temporary change by its reason (Summer hours) or a date it covers (YYYY-MM-DD), when the id is not given. */
  override?: string | null;
}

export interface Page_OverrideOut_ {
  /** The rows of this page, in the order asked for. */
  rows: OverrideOut[];
  /** Rows that match, over all pages. */
  total: number;
  /** The page size applied. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface Page_SpecialDayOut_ {
  /** The rows of this page, in the order asked for. */
  rows: SpecialDayOut[];
  /** Rows that match, over all pages. */
  total: number;
  /** The page size applied. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface SetDayIn {
  /** The day of the week: 0 = Monday … 6 = Sunday, or its name (monday, lunes). */
  weekday: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  /** True: closed all day (its intervals are ignored). False: open in its intervals. */
  is_closed?: boolean;
  /** The opening intervals, one per stretch (a split shift is two: 10:00–14:00 and 17:00–20:00); at most 12, in any order. Required when it is open. */
  intervals?: IntervalIn[];
}

export interface SetDaysIn {
  /** The days of the usual week to set, each once, with its hours as for one day; the days not sent keep theirs. */
  days: SetDayIn[];
}

export interface SettingsIn {
  /** The day the week's table starts on: 1 = Monday … 7 = Sunday. Empty: left as it is. */
  week_starts_on?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | null;
}

export interface SettingsOut {
  /** The day the week starts on: 1 = Monday … 7 = Sunday. */
  week_starts_on: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  /** True once somebody saved a day or confirmed the week; false while it is the default week. */
  hours_confirmed: boolean;
  /** The business's time zone (IANA name, such as Europe/Madrid): the clock every date and hour here is read on. */
  timezone: string;
}

export interface SpanOut {
  /** Opening, the business's wall-clock date and time, without offset. */
  start: string;
  /** Closing (excluded), without offset; the next day when it crosses midnight. */
  end: string;
}

/** A special day as the bulk takes it: the rules of its intervals are checked day by day. */
export interface SpecialDayFields {
  /** The date, YYYY-MM-DD (a real calendar date). */
  date: string;
  /** Its name (Christmas, Local holiday). */
  name: string;
  /** True: closed all day (its intervals are ignored). False: open in its intervals. Closed by default. */
  is_closed?: boolean;
  /** The opening intervals, one per stretch (a split shift is two: 10:00–14:00 and 17:00–20:00); at most 12, in any order. Required when it is open. */
  intervals?: IntervalIn[];
  /** True: it repeats on the same day and month every year (also the years before). */
  recurring_yearly?: boolean;
  /** Optional notes, up to 1000 characters. */
  notes?: string;
}

export interface SpecialDayIn {
  /** The date, YYYY-MM-DD (a real calendar date). */
  date: string;
  /** Its name (Christmas, Local holiday). */
  name: string;
  /** True: closed all day (its intervals are ignored). False: open in its intervals. Closed by default. */
  is_closed?: boolean;
  /** The opening intervals, one per stretch (a split shift is two: 10:00–14:00 and 17:00–20:00); at most 12, in any order. Required when it is open. */
  intervals?: IntervalIn[];
  /** True: it repeats on the same day and month every year (also the years before). */
  recurring_yearly?: boolean;
  /** Optional notes, up to 1000 characters. */
  notes?: string;
}

export interface SpecialDayListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, for the next pages. */
  offset?: number;
  /** Free text to search. Name or notes. */
  search?: string | null;
  /** Only the special days on or after this date, YYYY-MM-DD (the stored date, also for yearly ones). */
  date_from?: string | null;
  /** Only the special days on or before this date, YYYY-MM-DD. */
  date_to?: string | null;
  /** Only the special days whose name contains this. */
  name?: string | null;
  /** True: only the closed ones; false: only the open ones. */
  is_closed?: boolean | null;
  /** True: only the yearly ones; false: only the one-off ones. */
  recurring_yearly?: boolean | null;
  /** Column to sort by; ties keep a stable order by id. */
  sort?: 'date' | 'name' | 'is_closed' | 'recurring_yearly' | 'id';
  /** Sort direction: asc or desc. */
  dir?: 'asc' | 'desc';
}

export interface SpecialDayOut {
  /** The id of the special day. */
  id: string;
  /** Its date, YYYY-MM-DD; a yearly one also rules that day and month of every other year. */
  date: string;
  /** Its name, as the business wrote it. */
  name: string;
  /** True: closed all day. False: open in its intervals. */
  is_closed: boolean;
  /** True: it repeats on the same day and month every year. */
  recurring_yearly: boolean;
  /** Its notes; empty when there are none. */
  notes: string;
  /** The opening intervals, sorted by opening time; empty when closed. */
  intervals: IntervalOut[];
}

/** Only what is sent changes; sent intervals replace them all. */
export interface SpecialDayPatchIn {
  /** The id of the special day; or say it by name or date in special_day. */
  id?: string | null;
  /** The special day by its name (Christmas) or its date (YYYY-MM-DD), when the id is not given. */
  special_day?: string | null;
  /** The new date, YYYY-MM-DD. */
  date?: string | null;
  /** The new name. */
  name?: string | null;
  /** True: closed all day (its intervals are ignored). False: open in its intervals. Sending intervals without it opens a closed day. */
  is_closed?: boolean | null;
  /** The opening intervals, one per stretch (a split shift is two: 10:00–14:00 and 17:00–20:00); at most 12, in any order. Required when it is open. They replace all the ones it had. */
  intervals?: IntervalIn[] | null;
  /** True: it repeats on the same day and month every year. */
  recurring_yearly?: boolean | null;
  /** The new notes; empty text clears them. */
  notes?: string | null;
}

export interface SpecialDayRefIn {
  /** The id of the special day; or say it by name or date in special_day. */
  id?: string | null;
  /** The special day by its name (Christmas) or its date (YYYY-MM-DD), when the id is not given. */
  special_day?: string | null;
}

export interface WeekDayOut {
  /** 0 = Monday … 6 = Sunday. */
  weekday: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  /** The day's name in the reader's language. */
  name: string;
  /** The id of the weekday's row; null when the day is not set. */
  id: string | null;
  /** False: nothing configured for that day (not open, not closed). */
  is_set: boolean;
  /** True: closed all day. False: open in its intervals. */
  is_closed: boolean;
  /** The opening intervals, sorted by opening time; empty when closed or not set. */
  intervals: IntervalOut[];
}

export interface WeekOut {
  /** 1 = Monday … 7 = Sunday: the order of days. */
  week_starts_on: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  /** False while the week is the default one nobody has saved or confirmed. */
  confirmed: boolean;
  /** The business's time zone (IANA name, such as Europe/Madrid): the clock every date and hour here is read on. */
  timezone: string;
  /** The seven days, from the one the week starts on. */
  days: WeekDayOut[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** Says whether the business is open at a moment (now if none is given) on its own clock, which rule decided and why, as a stable code. The rule that decides is the special day of that date, else a yearly special day, else a temporary change, else the usual week, else none (no_hours: not open). Its intervals are every opening interval of that day, not only the running one; with overnight_open, the eve's interval still running. For whole days use schedule.hours.for_range. */
    'schedule.business.is_open': { input: IsOpenIn; output: IsOpenOut };
    /** Returns the opening hours of each day of a range (1 to 366 days): the rule that governs each day and its opening spans as wall-clock date and time. The authoritative answer to when the business is open on given dates, holidays and temporary changes included: a booking fits when it lies inside one span of its day or of the eve (past midnight). For one moment use schedule.business.is_open. */
    'schedule.hours.for_range': { input: HoursRangeIn; output: HoursRangeOut };
    /** Adds a temporary change of the opening hours for a range of dates (holidays, summer hours, works): closed, or the same intervals every day of the range. Two temporary changes never cover the same day: an overlap is refused (409 schedule.override_overlaps). A special day wins over it on its date. For a single date use schedule.special_day.create. */
    'schedule.override.create': { input: OverrideIn; output: OverrideOut };
    /** Deletes a temporary change, named by id, by reason or by a date it covers, with its hours; the usual week rules those dates again. Cannot be undone. A reason that fits several asks which one (409 schedule.ambiguous_reference). */
    'schedule.override.delete': { input: OverrideRefIn; output: DeletedOut };
    /** Returns one temporary change by its id, with its intervals: what a link to it opens and what names it on the confirmation card of a write. To find temporary changes by reason or dates, or to browse them, use schedule.override.list. */
    'schedule.override.get': { input: ByIdIn; output: OverrideOut };
    /** Lists the temporary changes of the opening hours (date ranges closed or with other hours), filtered by text, reason, dates or closed, in pages of up to 100. Each comes with its intervals, sorted by start date by default. A special day on a date inside a temporary change wins over it; the hours that really apply to a date come from schedule.hours.for_range. */
    'schedule.override.list': { input: OverrideListIn; output: Page_OverrideOut_ };
    /** Corrects a temporary change, named by id, by reason or by a date it covers: its dates, reason, closed or hours. Only what is sent changes; sent intervals replace them all and open a closed change. New dates may not end before they start nor overlap another change (409 schedule.override_overlaps). */
    'schedule.override.update': { input: OverridePatchIn; output: OverrideOut };
    /** Returns the settings of the opening hours: the day the week starts on, whether the hours are confirmed, and the business's time zone. The time zone is the clock every hour of the schedule is read on; it is the business's own and is not changed here. hours_confirmed is false while the week is still the default one nobody saved or confirmed. */
    'schedule.settings.get': { input: Record<string, never>; output: SettingsOut };
    /** Changes the day the opening week starts on (1 = Monday … 7 = Sunday): only the order the week is shown in, never an hour. Only what is sent changes, and only a real change is announced. The time zone is the business's and is not set here. */
    'schedule.settings.update': { input: SettingsIn; output: SettingsOut };
    /** Adds several special days at once (1 to 366, such as the year's holidays); a day whose date is taken or whose hours are not valid is skipped with its reason. The rest go in. It returns the ids created, in the order sent, and each skipped day with its position, date and code (already_exists or invalid_hours). For a single day use schedule.special_day.create. */
    'schedule.special_day.bulk_create': { input: BulkSpecialDayIn; output: BulkCreatedOut };
    /** Adds a special day: one date closed all day (a holiday) or open with other hours, once or every year on the same day and month. One special day per date: a taken date is refused (409 schedule.special_day_exists). It wins over temporary changes and the usual week. For a range of dates use schedule.override.create; for many dates, schedule.special_day.bulk_create. */
    'schedule.special_day.create': { input: SpecialDayIn; output: SpecialDayOut };
    /** Deletes a special day, named by id, by name or by date, with its hours; its date is free again and follows the temporary changes or the usual week. Cannot be undone. A name that fits several asks which one (409 schedule.ambiguous_reference). */
    'schedule.special_day.delete': { input: SpecialDayRefIn; output: DeletedOut };
    /** Returns one special day by its id, with its intervals: what a link to it opens and what names it on the confirmation card of a write. To find special days by name or date, or to browse them, use schedule.special_day.list. */
    'schedule.special_day.get': { input: ByIdIn; output: SpecialDayOut };
    /** Lists the special days (holidays, closures, dates with other hours), filtered by text, name, dates, closed or yearly, in pages of up to 100. Each comes with its intervals, sorted by date by default. It lists what was entered; the hours that really apply to a date (with the temporary changes and the usual week) come from schedule.hours.for_range. */
    'schedule.special_day.list': { input: SpecialDayListIn; output: Page_SpecialDayOut_ };
    /** Corrects a special day, named by id, by name or by date: its date, name, closed or hours, yearly or notes. Only what is sent changes; sent intervals replace them all and open a closed day. A date already taken is refused (409 schedule.special_day_exists) and a name that fits several asks which one (409 schedule.ambiguous_reference). */
    'schedule.special_day.update': { input: SpecialDayPatchIn; output: SpecialDayOut };
    /** Confirms the usual week as it is saved (usually the default week set up when the app was turned on) without changing any hour. Confirming a week already confirmed changes nothing; with no weekday saved at all it is refused (409 schedule.no_week). To change the hours use schedule.week.set_day or schedule.week.set_days. */
    'schedule.week.confirm': { input: Record<string, never>; output: WeekOut };
    /** Returns the usual opening week: the seven days, from the one the week starts on, each closed, not set or with its opening intervals. Several intervals are a split shift, a closing at or before the opening runs past midnight and 00:00–00:00 is open 24 hours; confirmed is false while the week is still the default one nobody saved or confirmed. It ignores special days and temporary changes: for the hours of real dates use schedule.hours.for_range or schedule.business.is_open. */
    'schedule.week.get': { input: Record<string, never>; output: WeekOut };
    /** Sets the opening hours of one day of the usual week (by number, 0 = Monday, or by name): closed, or its intervals, replacing what the day had. Intervals may be a split shift, run past midnight or be 00:00–00:00 for 24 hours. Saving a day also confirms the week. For several days in one go use schedule.week.set_days; for one date only, a special day. */
    'schedule.week.set_day': { input: SetDayIn; output: WeekOut };
    /** Sets the usual opening hours of several weekdays at once (1 to 7, each once), each closed or with its intervals as schedule.week.set_day does for one. The days not sent keep their hours; all of them are saved together, and the week is confirmed. */
    'schedule.week.set_days': { input: SetDaysIn; output: WeekOut };
  }
}
