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
  date: string;
  /** Why it was skipped. */
  code: 'already_exists' | 'invalid_hours';
  /** The reason, in the reader's language. */
  message: string;
}

export interface BulkSpecialDayIn {
  /** The special days to create, 1 to 366. */
  special_days: SpecialDayFields[];
}

export interface ByIdIn {
  /** The record's id. */
  id: string;
}

export interface DayHoursOut {
  date: string;
  /** Which rule governs the day: special_day, override, weekly or none. */
  source: 'special_day' | 'override' | 'weekly' | 'none';
  rule_id: string | null;
  /** The special day's name or the change's reason; empty for the week. */
  name: string;
  is_closed: boolean;
  intervals: IntervalOut[];
  /** The intervals as wall-clock date and time; a booking fits inside one. */
  spans: SpanOut[];
}

export interface DeletedOut {
  id: string;
}

export interface HoursRangeIn {
  /** First day, YYYY-MM-DD, on the business's calendar (between 1900 and 2200). */
  date_from: string;
  /** Last day, YYYY-MM-DD (included); empty = the first day alone. */
  date_to?: string | null;
}

export interface HoursRangeOut {
  timezone: string;
  days: DayHoursOut[];
}

export interface IntervalIn {
  /** Opening time, HH:MM on the business's clock. */
  open_time: string;
  /** Closing time, HH:MM. Earlier than (or equal to) the opening crosses midnight (22:00–02:00); 00:00–00:00 is open 24 hours. */
  close_time: string;
}

export interface IntervalOut {
  /** Opening time on the business's clock. */
  open_time: string;
  /** Closing time; at or before the opening it crosses midnight. */
  close_time: string;
}

export interface IsOpenIn {
  /** The moment: an instant with its offset (2026-08-18T08:00:00Z), converted to the business's clock; or the shop's own wall clock without offset (2026-08-18T10:00 — «tomorrow at ten» is written so). Empty: now. Between 1900 and 2200. */
  when?: string | null;
}

export interface IsOpenOut {
  is_open: boolean;
  /** Why, as a stable code the caller phrases in its own language. */
  code: 'exception_closed' | 'exception_hours' | 'open_interval' | 'closed_today' | 'overnight_open' | 'outside_hours' | 'no_hours';
  /** Which rule decided: special_day, override, weekly or none. */
  source: 'special_day' | 'override' | 'weekly' | 'none';
  /** The row that decided (null with no rule). */
  rule_id: string | null;
  /** Every opening interval of that day under the rule that decided, HH:MM–HH:MM; with overnight_open, the interval of the day before that is still running. */
  intervals: string[];
  timezone: string;
  /** The business's date of the moment. */
  today: string;
  /** The business's time of the moment, HH:MM. */
  current_time: string;
  /** The name of the special day or the reason of the change that decided. */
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
  /** Only the changes starting on or after this date. */
  start_from?: string | null;
  /** Only the changes starting on or before this date. */
  start_to?: string | null;
  /** Only the changes ending on or after this date. */
  end_from?: string | null;
  /** Only the changes ending on or before this date. */
  end_to?: string | null;
  /** Only the changes whose reason contains this. */
  reason?: string | null;
  /** True: only the closed ones; false: only the open ones. */
  is_closed?: boolean | null;
  /** Column to sort by. */
  sort?: 'start_date' | 'end_date' | 'reason' | 'is_closed' | 'id';
  /** Sort direction: asc or desc. */
  dir?: 'asc' | 'desc';
}

export interface OverrideOut {
  id: string;
  start_date: string;
  end_date: string;
  reason: string;
  is_closed: boolean;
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
  /** The new last day, YYYY-MM-DD. */
  end_date?: string | null;
  /** The new reason. */
  reason?: string | null;
  /** True: closed all day (its intervals are ignored). False: open in its intervals. */
  is_closed?: boolean | null;
  /** The opening intervals, one per stretch (a split shift is two: 10:00–14:00 and 17:00–20:00); at most 12, in any order. Required when it is open. */
  intervals?: IntervalIn[] | null;
}

export interface OverrideRefIn {
  /** The id of the temporary change; or say it by reason or date in override. */
  id?: string | null;
  /** The temporary change by its reason (Summer hours) or a date it covers (YYYY-MM-DD), when the id is not given. */
  override?: string | null;
}

export interface Page_OverrideOut_ {
  rows: OverrideOut[];
  /** Rows that match, over all pages. */
  total: number;
  limit: number;
  offset: number;
}

export interface Page_SpecialDayOut_ {
  rows: SpecialDayOut[];
  /** Rows that match, over all pages. */
  total: number;
  limit: number;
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
  /** The day the week's table starts on: 1 = Monday … 7 = Sunday. */
  week_starts_on?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | null;
}

export interface SettingsOut {
  /** 1 = Monday … 7 = Sunday. */
  week_starts_on: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  /** Somebody saved a day or confirmed the week. */
  hours_confirmed: boolean;
  /** The business's time zone (IANA): the clock the hours are read with. */
  timezone: string;
}

export interface SpanOut {
  /** Opening, the business's wall-clock date and time. */
  start: string;
  /** Closing (excluded); the next day when it crosses midnight. */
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
  /** Optional notes. */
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
  /** Optional notes. */
  notes?: string;
}

export interface SpecialDayListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, for the next pages. */
  offset?: number;
  /** Free text to search. Name or notes. */
  search?: string | null;
  /** Only the special days on or after this date. */
  date_from?: string | null;
  /** Only the special days on or before this date. */
  date_to?: string | null;
  /** Only the special days whose name contains this. */
  name?: string | null;
  /** True: only the closed ones; false: only the open ones. */
  is_closed?: boolean | null;
  /** True: only the yearly ones; false: only the one-off ones. */
  recurring_yearly?: boolean | null;
  /** Column to sort by. */
  sort?: 'date' | 'name' | 'is_closed' | 'recurring_yearly' | 'id';
  /** Sort direction: asc or desc. */
  dir?: 'asc' | 'desc';
}

export interface SpecialDayOut {
  id: string;
  date: string;
  name: string;
  is_closed: boolean;
  recurring_yearly: boolean;
  notes: string;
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
  /** True: closed all day (its intervals are ignored). False: open in its intervals. */
  is_closed?: boolean | null;
  /** The opening intervals, one per stretch (a split shift is two: 10:00–14:00 and 17:00–20:00); at most 12, in any order. Required when it is open. */
  intervals?: IntervalIn[] | null;
  /** True: it repeats on the same day and month every year. */
  recurring_yearly?: boolean | null;
  /** The new notes. */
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
  /** The row of the day; null when the day is not set. */
  id: string | null;
  /** False: nothing configured for that day (not open, not closed). */
  is_set: boolean;
  is_closed: boolean;
  intervals: IntervalOut[];
}

export interface WeekOut {
  /** 1 = Monday … 7 = Sunday: the order of ``days``. */
  week_starts_on: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  /** False while the week is the default one nobody has saved or confirmed. */
  confirmed: boolean;
  /** The business's time zone (IANA), the clock the hours are read with. */
  timezone: string;
  /** The seven days, from the one the week starts on. */
  days: WeekDayOut[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** SCHEDULE-F10; the rules are the server's own, the caller only says when. **How to call it:** ```js client.api.call('schedule.business.is_open', {...}) ``` With an API key: `GET /schedule/is_open` **In the manual:** - Ask whether the business is open at a moment (`SCHEDULE-F10`) */
    'schedule.business.is_open': { input: IsOpenIn; output: IsOpenOut };
    /** SCHEDULE-F11: what the appointment book crosses with each professional's availability (staff). **How to call it:** ```js client.api.call('schedule.hours.for_range', {...}) ``` With an API key: `GET /schedule/hours` **In the manual:** - Give Appointments the hours of some days (`SCHEDULE-F11`) - The customer asks about the business on WhatsApp (`WHATSAPP_INBOX-F43`) */
    'schedule.hours.for_range': { input: HoursRangeIn; output: HoursRangeOut };
    /** SCHEDULE-F05: two temporary changes never cover the same day. **How to call it:** ```js client.api.call('schedule.override.create', {...}) ``` With an API key: `POST /schedule/overrides` **In the manual:** - Add a temporary change (`SCHEDULE-F05`) */
    'schedule.override.create': { input: OverrideIn; output: OverrideOut };
    /** SCHEDULE-F06. **How to call it:** ```js client.api.call('schedule.override.delete', {...}) ``` With an API key: `POST /schedule/overrides/delete` **In the manual:** - Delete a special day or a temporary change (`SCHEDULE-F06`) */
    'schedule.override.delete': { input: OverrideRefIn; output: DeletedOut };
    /** **How to call it:** ```js client.api.call('schedule.override.get', {...}) ``` With an API key: `GET /schedule/overrides/detail` **In the manual:** - Delete a special day or a temporary change (`SCHEDULE-F06`) - Correct a special day or a temporary change (`SCHEDULE-F13`) */
    'schedule.override.get': { input: ByIdIn; output: OverrideOut };
    /** **How to call it:** ```js client.api.call('schedule.override.list', {...}) ``` With an API key: `GET /schedule/overrides` **In the manual:** - Add a temporary change (`SCHEDULE-F05`) - Delete a special day or a temporary change (`SCHEDULE-F06`) - Correct a special day or a temporary change (`SCHEDULE-F13`) */
    'schedule.override.list': { input: OverrideListIn; output: Page_OverrideOut_ };
    /** SCHEDULE-F13; no change, no event. **How to call it:** ```js client.api.call('schedule.override.update', {...}) ``` With an API key: `POST /schedule/overrides/update` **In the manual:** - Correct a special day or a temporary change (`SCHEDULE-F13`) */
    'schedule.override.update': { input: OverridePatchIn; output: OverrideOut };
    /** **How to call it:** ```js client.api.call('schedule.settings.get', {}) ``` With an API key: `GET /schedule/settings` **In the manual:** - Confirm the default week (`SCHEDULE-F03`) - Choose which day the week starts on (`SCHEDULE-F08`) - See the time zone the schedule is read with (`SCHEDULE-F09`) */
    'schedule.settings.get': { input: Record<string, never>; output: SettingsOut };
    /** SCHEDULE-F08: the first save creates the row; only a change says so. **How to call it:** ```js client.api.call('schedule.settings.update', {...}) ``` With an API key: `POST /schedule/settings` **In the manual:** - Choose which day the week starts on (`SCHEDULE-F08`) */
    'schedule.settings.update': { input: SettingsIn; output: SettingsOut };
    /** SCHEDULE-F07: tolerant per day, never silent; one «created» per day that went in. **How to call it:** ```js client.api.call('schedule.special_day.bulk_create', {...}) ``` With an API key: `POST /schedule/special_days/bulk_create` **In the manual:** - Load several special days at once (`SCHEDULE-F07`) */
    'schedule.special_day.bulk_create': { input: BulkSpecialDayIn; output: BulkCreatedOut };
    /** SCHEDULE-F04: one special day per date. **How to call it:** ```js client.api.call('schedule.special_day.create', {...}) ``` With an API key: `POST /schedule/special_days` **In the manual:** - Add a special day (`SCHEDULE-F04`) */
    'schedule.special_day.create': { input: SpecialDayIn; output: SpecialDayOut };
    /** SCHEDULE-F06. **How to call it:** ```js client.api.call('schedule.special_day.delete', {...}) ``` With an API key: `POST /schedule/special_days/delete` **In the manual:** - Delete a special day or a temporary change (`SCHEDULE-F06`) */
    'schedule.special_day.delete': { input: SpecialDayRefIn; output: DeletedOut };
    /** **How to call it:** ```js client.api.call('schedule.special_day.get', {...}) ``` With an API key: `GET /schedule/special_days/detail` **In the manual:** - Delete a special day or a temporary change (`SCHEDULE-F06`) - Correct a special day or a temporary change (`SCHEDULE-F13`) */
    'schedule.special_day.get': { input: ByIdIn; output: SpecialDayOut };
    /** **How to call it:** ```js client.api.call('schedule.special_day.list', {...}) ``` With an API key: `GET /schedule/special_days` **In the manual:** - Add a special day (`SCHEDULE-F04`) - Delete a special day or a temporary change (`SCHEDULE-F06`) - Correct a special day or a temporary change (`SCHEDULE-F13`) */
    'schedule.special_day.list': { input: SpecialDayListIn; output: Page_SpecialDayOut_ };
    /** SCHEDULE-F13; no change, no event. **How to call it:** ```js client.api.call('schedule.special_day.update', {...}) ``` With an API key: `POST /schedule/special_days/update` **In the manual:** - Correct a special day or a temporary change (`SCHEDULE-F13`) */
    'schedule.special_day.update': { input: SpecialDayPatchIn; output: SpecialDayOut };
    /** SCHEDULE-F03: no hour travels; confirming twice says nothing. **How to call it:** ```js client.api.call('schedule.week.confirm', {}) ``` With an API key: `POST /schedule/week/confirm` **In the manual:** - Confirm the default week (`SCHEDULE-F03`) */
    'schedule.week.confirm': { input: Record<string, never>; output: WeekOut };
    /** SCHEDULE-F01: the seven days, from the one the settings say. **How to call it:** ```js client.api.call('schedule.week.get', {}) ``` With an API key: `GET /schedule/week` **In the manual:** - See the week's hours (`SCHEDULE-F01`) - Confirm the default week (`SCHEDULE-F03`) - The customer asks about the business on WhatsApp (`WHATSAPP_INBOX-F43`) */
    'schedule.week.get': { input: Record<string, never>; output: WeekOut };
    /** SCHEDULE-F02: the day's intervals are replaced, and whoever saves a day has seen the week. **How to call it:** ```js client.api.call('schedule.week.set_day', {...}) ``` With an API key: `POST /schedule/week/set_day` **In the manual:** - Set a day's hours (`SCHEDULE-F02`) */
    'schedule.week.set_day': { input: SetDayIn; output: WeekOut };
    /** SCHEDULE-F14: each day sent is saved as SCHEDULE-F02 saves one, all in one write. **How to call it:** ```js client.api.call('schedule.week.set_days', {...}) ``` With an API key: `POST /schedule/week/set_days` **In the manual:** - Set the hours of several days at once (`SCHEDULE-F14`) */
    'schedule.week.set_days': { input: SetDaysIn; output: WeekOut };
  }
}
