// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface AppointmentCreateIn {
  /** The customer's card id. */
  customer_id?: string | null;
  /** The customer as a person says it: her name or a part of it, her phone or her email. */
  customer?: string | null;
  /** The services, in order (e.g. a cut then a colour), each by its id or its name. */
  services: ServiceRefIn[];
  /** The professional's id (a staff member). */
  staff_id?: string | null;
  /** The professional's name (e.g. Ana). */
  staff?: string | null;
  /** When it starts: the business's wall-clock date and time (2026-10-19 10:00), or an instant with its zone. */
  start: string;
  /** How many minutes it lasts; empty = the sum of its services (each the professional's own length if set). */
  duration_minutes?: number | null;
  /** Notes the customer may see (e.g. bring the colour reference). */
  notes?: string;
  /** Notes for the team only (allergies, the colour formula). */
  internal_notes?: string;
  /** How it was booked: counter or phone (the team), online or whatsapp (the customer herself). */
  source?: 'counter' | 'phone' | 'online' | 'whatsapp';
  /** True only after the person saw the overlapping appointments and chose to book anyway (front desk only). */
  confirm_overlap?: boolean;
}

export interface AppointmentListIn {
  /** First business day (YYYY-MM-DD). */
  date_from: string;
  /** Last business day (included; at most 62 days on); empty = the first. */
  date_to?: string | null;
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip. */
  offset?: number;
  /** Only this professional's appointments. */
  staff_id?: string | null;
  /** Only this professional's appointments, by name. */
  staff?: string | null;
  /** True: only the appointments without a professional. */
  unassigned?: boolean | null;
  /** Only this customer's appointments. */
  customer_id?: string | null;
  /** Only this status. */
  status?: 'pending' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'no_show' | null;
  /** Text in the number, the customer's name or a service. */
  search?: string;
  /** Order: start (default), number, customer, professional, status. */
  sort?: 'start' | '-start' | 'number' | '-number' | 'customer_name' | '-customer_name' | 'staff_name' | '-staff_name' | 'status' | '-status';
}

export interface AppointmentOut {
  /** The appointment's id. */
  id: string;
  /** Its number (APT-20261019-0004). */
  number: string;
  /** The customer's card id (Customers). */
  customer_id: string;
  /** Empty when the customer's data was erased. */
  customer_name: string;
  /** Empty = unassigned (its professional left). */
  staff_id: string | null;
  /** Empty while unassigned. */
  staff_name: string;
  /** On the business's clock. */
  start: string;
  /** When it ends, at the business's time. */
  end: string;
  /** How many minutes it lasts. */
  duration_minutes: number;
  /** pending (to confirm), confirmed, in_progress, completed, cancelled or no_show. */
  status: 'pending' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';
  /** Its status as the screens name it, in the language of the request. */
  status_label: string;
  /** How it was booked: counter or phone (the team), online or whatsapp (the customer). */
  source: 'counter' | 'phone' | 'online' | 'whatsapp';
  /** Its services, in order. */
  services: LineOut[];
  /** The services' names, joined. */
  service_names: string;
  /** The sum of its services' prices, in cents. */
  total: number;
  /** Whether the customer booked it herself. */
  booked_by_customer: boolean;
  /** The sale that charged it; empty = not charged. */
  sale_id: string | null;
  /** The check open in the till (Sales) to charge it; empty = none. Charging again goes back to it. */
  order_id: string | null;
  /** The repeating appointment it belongs to; empty = none. */
  recurring_id: string | null;
  /** How the repeating appointment it comes from stands: active, paused, finished (no dates left) or deleted (it no longer exists: only its appointments are kept); empty = it comes from none. */
  recurring_state: 'active' | 'paused' | 'finished' | 'deleted' | null;
  /** The date of the repeating appointment it was booked for; empty = it does not repeat. */
  occurrence_date: string | null;
  /** Phone, in international format. */
  customer_phone: string | null;
  /** Email. */
  customer_email: string | null;
  /** Notes the customer may see. */
  notes: string;
  /** Notes for the team only. */
  internal_notes: string;
  /** When it was cancelled; empty = it was not. */
  cancelled_at: string | null;
  /** Why it was cancelled, if said. */
  cancellation_reason: string;
  /** Whether the customer cancelled it herself. */
  cancelled_by_customer: boolean;
  /** When it was charged at the till; empty = not charged. */
  charged_at: string | null;
  /** When it was booked. */
  created_at: string;
  /** When it last changed. */
  updated_at: string;
  /** Its day ready to say, in the caller's language on the business's clock (e.g. martes, 5 de marzo de 2030). */
  start_date_label: string;
  /** Its hour ready to say, in the caller's language on the business's clock (e.g. 10:30 AM, 10:30). */
  start_time_label: string;
  /** The words a card names it by, in the caller's language: its customer, day, hour and professional. */
  label: string;
}

export interface AppointmentPage {
  /** The rows of this page. */
  rows: AppointmentRow[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
  /** The business's time zone: every time is on its clock. */
  timezone: string;
}

export interface AppointmentRefIn {
  /** The appointment's id. */
  id?: string | null;
  /** The appointment's number (APT-YYYYMMDD-NNNN), when the id is not known. */
  number?: string | null;
}

/** An appointment as the agenda lists it: no contact and no notes. */
export interface AppointmentRow {
  /** The appointment's id. */
  id: string;
  /** Its number (APT-20261019-0004). */
  number: string;
  /** The customer's card id (Customers). */
  customer_id: string;
  /** Empty when the customer's data was erased. */
  customer_name: string;
  /** Empty = unassigned (its professional left). */
  staff_id: string | null;
  /** Empty while unassigned. */
  staff_name: string;
  /** On the business's clock. */
  start: string;
  /** When it ends, at the business's time. */
  end: string;
  /** How many minutes it lasts. */
  duration_minutes: number;
  /** pending (to confirm), confirmed, in_progress, completed, cancelled or no_show. */
  status: 'pending' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';
  /** Its status as the screens name it, in the language of the request. */
  status_label: string;
  /** How it was booked: counter or phone (the team), online or whatsapp (the customer). */
  source: 'counter' | 'phone' | 'online' | 'whatsapp';
  /** Its services, in order. */
  services: LineOut[];
  /** The services' names, joined. */
  service_names: string;
  /** The sum of its services' prices, in cents. */
  total: number;
  /** Whether the customer booked it herself. */
  booked_by_customer: boolean;
  /** The sale that charged it; empty = not charged. */
  sale_id: string | null;
  /** The check open in the till (Sales) to charge it; empty = none. Charging again goes back to it. */
  order_id: string | null;
  /** The repeating appointment it belongs to; empty = none. */
  recurring_id: string | null;
  /** How the repeating appointment it comes from stands: active, paused, finished (no dates left) or deleted (it no longer exists: only its appointments are kept); empty = it comes from none. */
  recurring_state: 'active' | 'paused' | 'finished' | 'deleted' | null;
  /** The date of the repeating appointment it was booked for; empty = it does not repeat. */
  occurrence_date: string | null;
}

export interface AppointmentsOut {
  /** The appointments booked, by their start. */
  rows: AppointmentOut[];
}

export interface BlockedTimeCreateIn {
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** What it is (e.g. Training, Holiday). */
  title: string;
  /** What it is: break, lunch, meeting, maintenance or other (holiday and vacation are kept for the assistant). */
  block_type?: 'holiday' | 'vacation' | 'break' | 'lunch' | 'meeting' | 'maintenance' | 'other';
  /** When it starts: the business's wall-clock date and time (2026-10-19 10:00), or an instant with its zone. */
  start: string;
  /** When it ends (a whole day: its last day). */
  end: string;
  /** True: whole days, from the start's day to the end's day. */
  all_day?: boolean;
  /** Only this professional; empty = the whole business. */
  staff_id?: string | null;
  /** Only this professional, by name. */
  staff?: string | null;
  /** Why (optional). */
  reason?: string;
  /** Its repetition: without it, the block is one. */
  repeat?: BlockedTimeRepeatIn | null;
}

export interface BlockedTimeDeleteIn {
  /** The blocked period's id. */
  id: string;
  /** One date only, or that one and all that follow it in its repetition. */
  scope?: 'one' | 'following';
}

export interface BlockedTimeListIn {
  /** First business day (YYYY-MM-DD). */
  date_from: string;
  /** Last business day (included; at most 62 days on); empty = the first. */
  date_to?: string | null;
  /** How many rows (1 to 100). */
  limit?: number;
  /** How many rows to skip. */
  offset?: number;
  /** This professional's blocks and the whole business's. */
  staff_id?: string | null;
}

export interface BlockedTimeOut {
  /** The blocked period's id. */
  id: string;
  /** What it is (e.g. Training, Holiday). */
  title: string;
  /** Its type: break, lunch, meeting, maintenance, holiday, vacation or other. */
  block_type: 'holiday' | 'vacation' | 'break' | 'lunch' | 'meeting' | 'maintenance' | 'other';
  /** When it starts, at the business's time. */
  start: string;
  /** When it ends, at the business's time. */
  end: string;
  /** Whether it takes whole days. */
  all_day: boolean;
  /** The professional it blocks; empty = the whole business. */
  staff_id: string | null;
  /** The professional's name; empty = the whole business. */
  staff_name: string;
  /** Why, if said. */
  reason: string;
  /** Its repetition; empty when the block is one. */
  series_id: string | null;
  /** How it repeats; empty when the block is one. */
  repeat: BlockedTimeRepeatOut | null;
}

export interface BlockedTimePage {
  /** The rows of this page. */
  rows: BlockedTimeOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface BlockedTimeRepeatIn {
  /** How often it repeats. */
  frequency: 'daily' | 'weekly' | 'biweekly' | 'monthly';
  /** Its last day (included). */
  until: string;
}

export interface BlockedTimeRepeatOut {
  /** daily, weekly, biweekly (every two weeks) or monthly. */
  frequency: 'daily' | 'weekly' | 'biweekly' | 'monthly';
  /** Its last day (included). */
  until: string;
}

export interface BlockedTimeUpdateIn {
  /** The blocked period's id. */
  id: string;
  /** The new title (e.g. Training, Holiday). */
  title?: string | null;
  /** The new type: break, lunch, meeting, maintenance, holiday, vacation or other. */
  block_type?: 'holiday' | 'vacation' | 'break' | 'lunch' | 'meeting' | 'maintenance' | 'other' | null;
  /** When it starts: the business's wall-clock date and time (2026-10-19 10:00), or an instant with its zone. */
  start?: string | null;
  /** When it ends (a whole day: its last day). */
  end?: string | null;
  /** True: whole days, from the start's day to the end's day. */
  all_day?: boolean | null;
  /** Only this professional; empty = the whole business. */
  staff_id?: string | null;
  /** Only this professional, by name. */
  staff?: string | null;
  /** Why (optional). */
  reason?: string | null;
  /** One date only, or that one and all that follow it in its repetition. */
  scope?: 'one' | 'following';
  /** The repetition from that date on: only with the scope «following». */
  repeat?: BlockedTimeRepeatIn | null;
}

export interface BulkCreateIn {
  /** The customer's card id. */
  customer_id?: string | null;
  /** The customer as a person says it: her name or a part of it, her phone or her email. */
  customer?: string | null;
  /** The services, in order (e.g. a cut then a colour), each by its id or its name. */
  services: ServiceRefIn[];
  /** The professional's id. */
  staff_id?: string | null;
  /** The professional's name. */
  staff?: string | null;
  /** Every start to book (1 to 50), as in a single booking. */
  starts: string[];
  /** How many minutes it lasts; empty = the sum of its services (each the professional's own length if set). */
  duration_minutes?: number | null;
  /** Notes the customer may see, on every appointment. */
  notes?: string;
  /** True only after the person saw the overlapping appointments and chose to book anyway (front desk only). */
  confirm_overlap?: boolean;
}

export interface BulkDeleteIn {
  /** The appointments to delete. */
  ids: string[];
}

export interface BulkDeletedOut {
  /** The ids of the appointments deleted. */
  deleted: string[];
}

export interface CancelIn {
  /** True when the customer herself asks (WhatsApp, online): her ownership and the policy apply. */
  on_behalf_of_customer?: boolean;
  /** The customer asking (with on_behalf_of_customer). */
  customer_id?: string | null;
  /** The customer asking, by name, phone or email. */
  customer?: string | null;
  /** The appointment's id. */
  id?: string | null;
  /** The appointment's number (APT-YYYYMMDD-NNNN), when the id is not known. */
  number?: string | null;
  /** Why it is cancelled (optional; kept in its history). */
  reason?: string;
}

export interface ChargeOut {
  /** The appointment's id. */
  appointment_id: string;
  /** The check opened in the till (Sales). */
  order_id: string;
  /** The check's title in the till's open checks. */
  label: string;
}

export interface CheckIn {
  /** The services' ids, in order. */
  service_ids?: string[] | null;
  /** The services' names, in order (e.g. Haircut). */
  services?: string[] | null;
  /** The length when no services are said. */
  duration_minutes?: number | null;
  /** When it starts: the business's wall-clock date and time (2026-10-19 10:00), or an instant with its zone. */
  start: string;
  /** The professional's id; empty = the business alone. */
  staff_id?: string | null;
  /** The professional's name. */
  staff?: string | null;
  /** An appointment being moved: its own time does not count, and its services count even if archived. */
  exclude_id?: string | null;
  /** True when the customer books. */
  for_customer?: boolean;
}

export interface CheckOut {
  /** Whether the time can be booked. */
  available: boolean;
  /** Why not: invalid_start, in_past, too_soon, too_far, outside_schedule, outside_staff_hours, blocked or overlap. */
  code: string | null;
  /** Why not, in the person's language; empty when it can. */
  message: string;
  /** The professional's appointments it overlaps. */
  conflicts: ConflictOut[];
}

export interface ConflictOut {
  /** The appointment's id. */
  id: string;
  /** Its number (APT-20261019-0004). */
  number: string;
  /** The customer's name. */
  customer_name: string;
  /** When it starts, at the business's time. */
  start: string;
  /** When it ends. */
  end: string;
}

export interface CountForServiceIn {
  /** The service's id. */
  service_id?: string | null;
  /** The service's name, when its id is not known (e.g. Haircut). */
  service?: string | null;
}

export interface CountOut {
  /** How many appointments. */
  count: number;
  /** The first one's start; empty when there is none. */
  earliest: string | null;
}

export interface DeletedOut {
  /** The id of what was deleted. */
  id: string;
}

export interface ForCustomerIn {
  /** The customer's card id. */
  customer_id?: string | null;
  /** The customer as a person says it: her name or a part of it, her phone or her email. */
  customer?: string | null;
  /** True: only the ones still to come that can be moved or cancelled (pending or confirmed, not over yet), the next one first. */
  upcoming?: boolean;
  /** How many appointments (1 to 100). */
  limit?: number;
  /** How many to skip. */
  offset?: number;
}

export interface HistoryIn {
  /** The appointment's id. */
  id?: string | null;
  /** The appointment's number (APT-YYYYMMDD-NNNN), when the id is not known. */
  number?: string | null;
  /** How many lines to return (1 to 100). */
  limit?: number;
  /** How many lines to skip. */
  offset?: number;
}

export interface HistoryOut {
  /** The entry's id. */
  id: string;
  /** What happened to the appointment. */
  action: 'created' | 'confirmed' | 'started' | 'completed' | 'cancelled' | 'no_show' | 'rescheduled' | 'staff_changed' | 'service_changed' | 'unassigned' | 'charged' | 'uncharged' | 'deleted' | 'restored';
  /** When it happened. */
  at: string;
  /** Who did it: a person's name, an API key's or the platform's own mark. */
  actor: string;
  /** Whether the customer did it herself. */
  by_customer: boolean;
  /** No person did it (actor): the platform (the system, an automation, a recovery). */
  by_platform: boolean;
  /** Why, if said. */
  reason: string;
  /** What it had before, only what changed. */
  old_value: Record<string, unknown>;
  /** What it has since, only what changed. */
  new_value: Record<string, unknown>;
}

export interface HistoryPage {
  /** The rows of this page. */
  rows: HistoryOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface LaneOut {
  /** The professional's id. */
  staff_id: string;
  /** The professional's name. */
  name: string;
  /** Their colour in the agenda. */
  color: string;
  /** False: no longer bookable (kept while it has appointments). */
  takes_bookings: boolean;
}

export interface LanesIn {
  /** First business day (YYYY-MM-DD). */
  date_from: string;
  /** Last business day (included; at most 62 days on); empty = the first. */
  date_to?: string | null;
}

export interface LanesOut {
  /** The professionals, in the order of the agenda. */
  rows: LaneOut[];
  /** Appointments without a professional in the range. */
  unassigned: number;
  /** The caller's own staff record, if linked. */
  own_staff_id: string | null;
  /** False: the caller sees their own agenda only. */
  sees_everyone: boolean;
  /** The business's time zone (IANA). */
  timezone: string;
}

export interface LineOut {
  /** The service's id. */
  service_id: string;
  /** The service's name when it was booked. */
  name: string;
  /** Its price when it was booked, in cents. */
  price: number;
  /** How many minutes it lasts. */
  duration_minutes: number;
}

export interface MaterializeIn {
  /** The repeating appointment's id. */
  id: string;
  /** Book from this date (the next_from of a previous run). */
  from_date?: string | null;
  /** Book up to this date (the to of a previous run). */
  to_date?: string | null;
}

export interface MaterializeOut {
  /** The repeating appointment. */
  recurring: RecurringOut;
  /** How many appointments this run booked. */
  booked: number;
  /** The first date this run booked; empty when it booked none. */
  first_booked: string | null;
  /** The last date this run booked; empty when it booked none. */
  last_booked: string | null;
  /** How many dates of the window were booked before. */
  already_booked: number;
  /** The dates that did not fit, each with its reason. */
  skipped: SkippedOut[];
  /** Run again from this date to book the rest of the window. */
  next_from: string | null;
  /** The last date of the booking window, up to which this run looked: not the series' last date nor the last one booked (last_booked). */
  to: string;
  /** Nothing to book yet: the series' next date beyond the window. */
  upcoming_date: string | null;
}

export interface NoticeOut {
  /** booked: the customer booked it herself; cancelled: she cancelled it herself. */
  kind: 'booked' | 'cancelled';
  /** When she did it. */
  at: string;
  /** The appointment's id. */
  id: string;
  /** Its number (APT-20261019-0004). */
  number: string;
  /** Empty once the customer's data was erased. */
  customer_name: string;
  /** Its services, by name. */
  service_names: string;
  /** The professional's name; empty = nobody yet. */
  staff_name: string;
  /** When it starts, at the business's time. */
  start: string;
  /** Its day ready to say, in the caller's language. */
  start_date_label: string;
  /** Its hour ready to say, in the caller's language on the business's clock. */
  start_time_label: string;
}

export interface NoticesIn {
  /** Only what happened from this instant on; empty = the last 24 hours. */
  since?: string | null;
  /** How many notices, the newest first (1 to 50). */
  limit?: number;
}

export interface NoticesOut {
  /** The notices, the newest first. */
  rows: NoticeOut[];
}

export interface PageIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
}

export interface RecurringCreateIn {
  /** The customer's card id. */
  customer_id?: string | null;
  /** The customer as a person says it: her name or a part of it, her phone or her email. */
  customer?: string | null;
  /** From when it repeats (YYYY-MM-DD). */
  start_date: string;
  /** daily, weekly, biweekly (every two weeks) or monthly. */
  frequency: 'daily' | 'weekly' | 'biweekly' | 'monthly';
  /** Weekly and biweekly: the weekday, Monday = 0; empty = the start date's. */
  day_of_week?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | null;
  /** The wall-clock time each appointment starts (HH:MM). */
  time: string;
  /** How many minutes it lasts; empty = the sum of its services (each the professional's own length if set). */
  duration_minutes?: number | null;
  /** Its last possible date (included); empty = no end. */
  end_date?: string | null;
  /** How many appointments in all; empty = no limit. */
  max_occurrences?: number | null;
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** The services, in order (e.g. a cut then a colour), each by its id or its name. */
  services: ServiceRefIn[];
  /** The professional's id. */
  staff_id?: string | null;
  /** The professional's name. */
  staff?: string | null;
}

export interface RecurringDeletedOut {
  /** The repeating appointment's id. */
  id: string;
}

export interface RecurringDetailOut {
  /** The repeating appointment's id. */
  id: string;
  /** The customer's card id (Customers). */
  customer_id: string;
  /** The customer's name. */
  customer_name: string;
  /** The professional's id; empty = nobody yet. */
  staff_id: string | null;
  /** Empty while it has no professional. */
  staff_name: string;
  /** Its services, in order. */
  services: RecurringLineOut[];
  /** Its services, by name. */
  service_names: string;
  /** daily, weekly, biweekly (every two weeks) or monthly. */
  frequency: 'daily' | 'weekly' | 'biweekly' | 'monthly';
  /** The weekday it falls on, Monday = 0; empty when it is not weekly nor biweekly. */
  day_of_week: 0 | 1 | 2 | 3 | 4 | 5 | 6 | null;
  /** The time each appointment starts, at the business's time. */
  time: string;
  /** How many minutes each appointment lasts. */
  duration_minutes: number;
  /** From when it repeats. */
  start_date: string;
  /** Its last possible date (included); empty = no end. */
  end_date: string | null;
  /** How many appointments in all; empty = no limit. */
  max_occurrences: number | null;
  /** When it ends, in the reader's words («After 6 appointments», its last day, «No end»). */
  ends: string;
  /** Whether it books new dates; false = paused. */
  is_active: boolean;
  /** The repeating appointment it came from, when one was changed from a date on. */
  split_from_id: string | null;
  /** When it was created. */
  created_at: string;
  /** Its next date from today; empty when it has none left. */
  next_date: string | null;
  /** Booked appointments an edit from the date asked on (today by default) would change. */
  upcoming: number;
  /** Appointments from that date on an edit leaves alone because they are charged. */
  charged: number;
  /** The same, because their check is open at the till. */
  open_check: number;
  /** The same, because they are in progress or completed. */
  started: number;
  /** How a person names it, as the series list titles one: its customer and how it repeats. */
  label: string;
}

export interface RecurringGetIn {
  /** The repeating appointment's id. */
  id: string;
  /** An edit would apply from this date: how many appointments it reaches. */
  from_date?: string | null;
}

export interface RecurringLineOut {
  /** The service's id. */
  service_id: string;
  /** The service's name. */
  name: string;
}

export interface RecurringListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Text in the customer's, a service's or the professional's name. */
  search?: string;
  /** Only the active (true) or the paused (false) ones. */
  is_active?: boolean | null;
  /** Only this repetition. */
  frequency?: 'daily' | 'weekly' | 'biweekly' | 'monthly' | null;
  /** Only this professional's. */
  staff_id?: string | null;
  /** Order. */
  sort?: 'customer_name' | '-customer_name' | 'staff_name' | '-staff_name' | 'start_date' | '-start_date' | 'time' | '-time';
}

export interface RecurringOut {
  /** The repeating appointment's id. */
  id: string;
  /** The customer's card id (Customers). */
  customer_id: string;
  /** The customer's name. */
  customer_name: string;
  /** The professional's id; empty = nobody yet. */
  staff_id: string | null;
  /** Empty while it has no professional. */
  staff_name: string;
  /** Its services, in order. */
  services: RecurringLineOut[];
  /** Its services, by name. */
  service_names: string;
  /** daily, weekly, biweekly (every two weeks) or monthly. */
  frequency: 'daily' | 'weekly' | 'biweekly' | 'monthly';
  /** The weekday it falls on, Monday = 0; empty when it is not weekly nor biweekly. */
  day_of_week: 0 | 1 | 2 | 3 | 4 | 5 | 6 | null;
  /** The time each appointment starts, at the business's time. */
  time: string;
  /** How many minutes each appointment lasts. */
  duration_minutes: number;
  /** From when it repeats. */
  start_date: string;
  /** Its last possible date (included); empty = no end. */
  end_date: string | null;
  /** How many appointments in all; empty = no limit. */
  max_occurrences: number | null;
  /** When it ends, in the reader's words («After 6 appointments», its last day, «No end»). */
  ends: string;
  /** Whether it books new dates; false = paused. */
  is_active: boolean;
  /** The repeating appointment it came from, when one was changed from a date on. */
  split_from_id: string | null;
  /** When it was created. */
  created_at: string;
}

export interface RecurringPage {
  /** The rows of this page. */
  rows: RecurringOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface RecurringRefIn {
  /** The repeating appointment's id. */
  id: string;
}

export interface RecurringUpdateIn {
  /** The repeating appointment's id. */
  id: string;
  /** The occurrence from which the change applies (this and all following). */
  from_date: string;
  /** The day that occurrence is taken to, when it changes day: the series repeats from it on. */
  moves_to?: string | null;
  /** The new repetition. */
  frequency?: 'daily' | 'weekly' | 'biweekly' | 'monthly' | null;
  /** The new weekday, Monday = 0. */
  day_of_week?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | null;
  /** The new time. */
  time?: string | null;
  /** The new length. */
  duration_minutes?: number | null;
  /** The professional who takes it over. */
  staff_id?: string | null;
  /** The professional who takes it over, by name. */
  staff?: string | null;
  /** The new services. */
  services?: ServiceRefIn[] | null;
  /** The new last date. */
  end_date?: string | null;
  /** The new number of appointments. */
  max_occurrences?: number | null;
}

export interface RecurringUpdatedOut {
  /** The series from the date on (a new one when it was split). */
  recurring: RecurringOut;
  /** How many booked appointments moved. */
  moved: number;
  /** Appointments that no longer fall on the pattern. */
  cancelled: number;
  /** Appointments left alone in all: charged, with their check open, in progress or completed. */
  locked: number;
  /** Of those left alone, how many are charged. */
  charged: number;
  /** Of those left alone, how many have their check open at the till. */
  open_check: number;
  /** Of those left alone, how many are in progress or completed. */
  started: number;
  /** Appointments that did not fit and keep their time. */
  skipped: SkippedOut[];
  /** New dates booked. */
  booked: number;
  /** New dates that could not be booked, with the reason. */
  not_booked: SkippedOut[];
  /** New dates are left to book from this one on: one run books at most 50. */
  next_from: string | null;
}

export interface RescheduleIn {
  /** True when the customer herself asks (WhatsApp, online): her ownership and the policy apply. */
  on_behalf_of_customer?: boolean;
  /** The customer asking (with on_behalf_of_customer). */
  customer_id?: string | null;
  /** The customer asking, by name, phone or email. */
  customer?: string | null;
  /** The appointment's id. */
  id?: string | null;
  /** The appointment's number (APT-YYYYMMDD-NNNN), when the id is not known. */
  number?: string | null;
  /** When it starts: the business's wall-clock date and time (2026-10-19 10:00), or an instant with its zone. */
  start?: string | null;
  /** The new length in minutes; empty keeps it. */
  duration_minutes?: number | null;
  /** The new professional's id; empty keeps the professional. */
  staff_id?: string | null;
  /** The new professional's name. */
  staff?: string | null;
  /** The new services; empty keeps them. */
  services?: ServiceRefIn[] | null;
  /** Why it moves (kept in its history). */
  reason?: string;
  /** True only after the person saw the overlapping appointments and chose to book anyway (front desk only). */
  confirm_overlap?: boolean;
}

export interface ServiceRefIn {
  /** The service's id. */
  service_id?: string | null;
  /** The service's name, when its id is not known (e.g. Haircut). */
  service?: string | null;
}

export interface SettingsIn {
  /** Minutes of a booking with no service length. */
  default_duration?: number | null;
  /** Minutes ahead the customer must book (the front desk books for now). */
  min_booking_notice?: number | null;
  /** Days ahead one may book (up to a year); 0 = no limit (a series then books 90 days). */
  max_advance_booking?: number | null;
  /** True: the front desk is warned and may book anyway; false: a hard block. */
  allow_overlapping?: boolean | null;
  /** The customer may cancel her appointment. */
  allow_customer_cancellation?: boolean | null;
  /** Hours before the start she may still cancel. */
  cancellation_notice_hours?: number | null;
  /** The calendar starts at this hour. */
  calendar_start_hour?: number | null;
  /** The calendar ends at this hour. */
  calendar_end_hour?: number | null;
  /** Minutes between free times. */
  slot_interval?: number | null;
  /** The customer's own bookings are born confirmed (false: pending, to review). */
  auto_confirm_online?: boolean | null;
  /** Once an appointment is charged at the till, it offers to book the next one with the same customer, services and professional. */
  offer_rebooking?: boolean | null;
}

export interface SettingsOut {
  /** Minutes of a booking whose services have no length. */
  default_duration: number;
  /** Minutes ahead the customer must book; the front desk may book for now. */
  min_booking_notice: number;
  /** Days ahead one may book; 0 = no limit. */
  max_advance_booking: number;
  /** True: the front desk is warned of an overlap and may book anyway; false: never. */
  allow_overlapping: boolean;
  /** Whether the customer may cancel her own appointment. */
  allow_customer_cancellation: boolean;
  /** Hours before the start until which the customer may cancel. */
  cancellation_notice_hours: number;
  /** The hour the calendar starts at (0 to 23). */
  calendar_start_hour: number;
  /** The hour the calendar ends at. */
  calendar_end_hour: number;
  /** Minutes between one free time and the next. */
  slot_interval: number;
  /** Whether the customer's own bookings are born confirmed; false: pending, to review. */
  auto_confirm_online: boolean;
  /** Whether charging an appointment at the till offers to book the next one. */
  offer_rebooking: boolean;
  /** The business's time zone (IANA). */
  timezone: string;
}

export interface SkippedOut {
  /** The date that was not booked. */
  occurrence_date: string;
  /** The reason, as a code. */
  code: string;
  /** The reason, in the person's language. */
  message: string;
}

export interface SlotOut {
  /** When the appointment would start, at the business's time. */
  start: string;
  /** When it would end. */
  end: string;
  /** Inside the minimum notice: only the front desk is offered it. */
  within_notice: boolean;
  /** The professionals free at that time. */
  staff_ids: string[];
}

export interface SlotsIn {
  /** The services' ids, in order. */
  service_ids?: string[] | null;
  /** The services' names, in order (e.g. Haircut). */
  services?: string[] | null;
  /** The length when no services are said. */
  duration_minutes?: number | null;
  /** The business day (YYYY-MM-DD). */
  date: string;
  /** Only this professional; empty = every one who can do it. */
  staff_id?: string | null;
  /** Only this professional, by name. */
  staff?: string | null;
  /** An appointment being moved: its own time does not count, and its services count even if archived. */
  exclude_id?: string | null;
  /** True when the customer books: the minimum notice applies and nothing overlaps. */
  for_customer?: boolean;
}

export interface SlotsOut {
  /** The business day. */
  date: string;
  /** The business's time zone (IANA). */
  timezone: string;
  /** How many minutes the appointment would last. */
  duration_minutes: number;
  /** The spans of the day the professional works, inside the calendar's hours: the opening hours, their shift and their time off; blocked time and appointments do not cut them. Empty: they do not work that day. Without a professional chosen, the business's opening hours. */
  windows: WindowOut[];
  /** The free times, in order; none = the day has no room. */
  slots: SlotOut[];
}

export interface UpdateIn {
  /** The appointment's id. */
  id?: string | null;
  /** The appointment's number (APT-YYYYMMDD-NNNN), when the id is not known. */
  number?: string | null;
  /** Notes the customer may see; empty clears them. */
  notes?: string | null;
  /** Notes for the team; empty clears them. */
  internal_notes?: string | null;
  /** The customer's phone on this appointment (saved as +34600111222); empty clears it. */
  customer_phone?: string | null;
  /** The customer's email on this appointment. */
  customer_email?: string | null;
  /** When it starts: the business's wall-clock date and time (2026-10-19 10:00), or an instant with its zone. */
  start?: string | null;
  /** The new length in minutes. */
  duration_minutes?: number | null;
  /** The new professional's id. */
  staff_id?: string | null;
  /** The new professional's name. */
  staff?: string | null;
  /** The new services. */
  services?: ServiceRefIn[] | null;
  /** True only after the person saw the overlapping appointments and chose to book anyway (front desk only). */
  confirm_overlap?: boolean;
}

export interface VisitOut {
  /** The appointment's id. */
  id: string;
  /** Its number (APT-20261019-0004). */
  number: string;
  /** The customer's card id (Customers). */
  customer_id: string;
  /** Empty when the customer's data was erased. */
  customer_name: string;
  /** Empty = unassigned (its professional left). */
  staff_id: string | null;
  /** Empty while unassigned. */
  staff_name: string;
  /** On the business's clock. */
  start: string;
  /** When it ends, at the business's time. */
  end: string;
  /** How many minutes it lasts. */
  duration_minutes: number;
  /** pending (to confirm), confirmed, in_progress, completed, cancelled or no_show. */
  status: 'pending' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';
  /** Its status as the screens name it, in the language of the request. */
  status_label: string;
  /** How it was booked: counter or phone (the team), online or whatsapp (the customer). */
  source: 'counter' | 'phone' | 'online' | 'whatsapp';
  /** Its services, in order. */
  services: LineOut[];
  /** The services' names, joined. */
  service_names: string;
  /** The sum of its services' prices, in cents. */
  total: number;
  /** Whether the customer booked it herself. */
  booked_by_customer: boolean;
  /** The sale that charged it; empty = not charged. */
  sale_id: string | null;
  /** The check open in the till (Sales) to charge it; empty = none. Charging again goes back to it. */
  order_id: string | null;
  /** The repeating appointment it belongs to; empty = none. */
  recurring_id: string | null;
  /** How the repeating appointment it comes from stands: active, paused, finished (no dates left) or deleted (it no longer exists: only its appointments are kept); empty = it comes from none. */
  recurring_state: 'active' | 'paused' | 'finished' | 'deleted' | null;
  /** The date of the repeating appointment it was booked for; empty = it does not repeat. */
  occurrence_date: string | null;
  /** Notes the customer may see. */
  notes: string;
  /** Notes for the team only. */
  internal_notes: string;
}

export interface VisitPage {
  /** The rows of this page. */
  rows: VisitOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface WindowOut {
  /** From. */
  start: string;
  /** To. */
  end: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** The professionals of the agenda for some business days: the bookable team, then whoever no longer takes bookings but still has appointments then. It also counts the pending or confirmed appointments, not yet charged, that have no professional. The appointments themselves are in appointment.appointment.list. */
    'appointment.agenda.lanes': { input: LanesIn; output: LanesOut };
    /** Books several times at once (1 to 50) for the same customer, services and professional, such as the sessions of a voucher or a course. All or none: the first time that does not fit refuses the whole batch with its reason. For one time use appointment.appointment.create; for a visit that repeats every week or month, appointment.recurring.create. */
    'appointment.appointment.bulk_create': { input: BulkCreateIn; output: AppointmentsOut };
    /** Deletes several appointments at once, all or none, under the same rules as appointment.appointment.delete. To free the time and keep the record, cancel them instead. */
    'appointment.appointment.bulk_delete': { input: BulkDeleteIn; output: BulkDeletedOut };
    /** Cancels an appointment and frees its time; the record stays, with an optional reason in its history. A pending, confirmed or no-show one can be cancelled, never a charged one. When the customer herself cancels, on_behalf_of_customer goes true with the customer: it must be hers and the business's cancellation policy applies. */
    'appointment.appointment.cancel': { input: CancelIn; output: AppointmentOut };
    /** Opens a check in Sales to charge an appointment at the till, in the customer's name, with a line per service at the price booked. It takes no payment: the check is charged in Sales, which marks the appointment charged and completed. While that check is open, charging again goes back to it; if one part of it is voided, charging again opens a check with that part only. Each line names the professional who did it, so a voucher of the customer can pay one. */
    'appointment.appointment.charge': { input: AppointmentRefIn; output: ChargeOut };
    /** Marks an appointment in progress (or confirmed) as completed: the service is done. It charges nothing; charging an appointment also completes it. */
    'appointment.appointment.complete': { input: AppointmentRefIn; output: AppointmentOut };
    /** Confirms a pending appointment, such as a booking the customer made herself that waits for review. */
    'appointment.appointment.confirm': { input: AppointmentRefIn; output: AppointmentOut };
    /** How many upcoming appointments (pending or confirmed) carry a service, and when the first one is. It is what to warn about before archiving the service. */
    'appointment.appointment.count_active_for_service': { input: CountForServiceIn; output: CountOut };
    /** How many upcoming appointments are still pending: the business has not confirmed them yet. */
    'appointment.appointment.count_to_confirm': { input: Record<string, never>; output: CountOut };
    /** Books an appointment for a customer, one or more services and a professional, each by name or id, at a time of the business's clock. Names, prices and lengths are frozen from the catalog. It is refused with its reason when the business is shut, the professional does not work then or is off, the time is blocked or too far ahead; and when it overlaps another appointment of the professional, unless confirm_overlap is true. source is online or whatsapp when the customer books herself. The free times are in appointment.availability.slots. */
    'appointment.appointment.create': { input: AppointmentCreateIn; output: AppointmentOut };
    /** Deletes an appointment from the agenda: it is archived, not destroyed. It must be pending, confirmed, cancelled or no-show, and not charged. Cancelling keeps the record in sight and is usually what is wanted. */
    'appointment.appointment.delete': { input: AppointmentRefIn; output: DeletedOut };
    /** One appointment, by its id or its number (APT-…), with the customer's contact, its services, its notes and its charge. */
    'appointment.appointment.get': { input: AppointmentRefIn; output: AppointmentOut };
    /** The history of one appointment: every change, when, who did it (or that the customer asked) and what changed (time, professional, service, status, charge). */
    'appointment.appointment.history': { input: HistoryIn; output: HistoryPage };
    /** Lists the appointments of one business day or a range of days: customer, services, professional, status and whether they are charged. It filters by professional, status, customer or a search text. Contact details and notes are in appointment.appointment.get; all the appointments of one customer, in appointment.appointment.list_for_customer. */
    'appointment.appointment.list': { input: AppointmentListIn; output: AppointmentPage };
    /** A customer's appointments, the newest first, or only the ones still to come (upcoming), the next one first. Each has its services, professional, status and the visit's notes (the internal one may hold a colour formula). It needs no dates. */
    'appointment.appointment.list_for_customer': { input: ForCustomerIn; output: VisitPage };
    'appointment.appointment.list_to_confirm': { input: PageIn; output: AppointmentPage };
    /** Records that the customer did not show up, once the appointment's time has passed. It must be pending or confirmed, and not charged. */
    'appointment.appointment.mark_no_show': { input: AppointmentRefIn; output: AppointmentOut };
    /** What customers booked or cancelled by themselves since a moment, the newest first. What the front desk did is not in it. Without since, the last 24 hours. */
    'appointment.appointment.notices': { input: NoticesIn; output: NoticesOut };
    /** Moves an appointment to another time, or changes its length, its professional or its services. Only a pending or confirmed one, not charged, moves, and it is judged like a new booking. When the customer herself asks, on_behalf_of_customer goes true with the customer: it must be hers and keep the minimum notice. For its notes or contact use appointment.appointment.update. */
    'appointment.appointment.reschedule': { input: RescheduleIn; output: AppointmentOut };
    /** Starts a pending or confirmed appointment: the customer arrived and the service begins. */
    'appointment.appointment.start': { input: AppointmentRefIn; output: AppointmentOut };
    /** Edits the notes, the customer's phone or email of an appointment, or its time, length, professional or services. Only what is sent changes. The notes change in any state; the phone is saved with its country code; the time, length, professional and services are judged like a move. */
    'appointment.appointment.update': { input: UpdateIn; output: AppointmentOut };
    /** Whether one given time can be booked, for a professional or for the business alone, and why not. The reasons: invalid_start, in_past, too_soon, too_far, outside_schedule (the business is shut), outside_staff_hours (the professional does not work then or is off), blocked and overlap (with the appointments it overlaps). They are the rules a booking applies. To find a free time use appointment.availability.slots. */
    'appointment.availability.check': { input: CheckIn; output: CheckOut };
    /** The free times of a business day to book some services (or a length), with one professional or with anybody who does them. Each time says which professionals are free, and the day says the spans the professional works (empty: not that day; without a professional, the opening hours). It crosses the opening hours, each professional's shift and time off, the blocked time and the appointments already booked, each with the buffer its services leave. for_customer is true when the customer books herself: the minimum notice applies. */
    'appointment.availability.slots': { input: SlotsIn; output: SlotsOut };
    /** Blocks a period of the agenda so nobody can book it: a break, a lunch, a meeting, a training or a holiday. It is for the whole business or for one professional, between two times or whole days (all_day), once or repeated. */
    'appointment.blocked_time.create': { input: BlockedTimeCreateIn; output: BlockedTimeOut };
    /** Removes a blocked period, whose id appointment.blocked_time.list gives: its time can be booked again. Of one that repeats, one date goes, or that one and all that follow it when the scope is following. */
    'appointment.blocked_time.delete': { input: BlockedTimeDeleteIn; output: DeletedOut };
    /** Lists the blocked periods (holidays, a professional's break, a meeting) that touch some business days. */
    'appointment.blocked_time.list': { input: BlockedTimeListIn; output: BlockedTimePage };
    /** Changes a blocked period: its title, type, times or whole days, professional or reason. Only what is sent changes. One that repeats changes on that date alone (scope one) or from it on (scope following). */
    'appointment.blocked_time.update': { input: BlockedTimeUpdateIn; output: BlockedTimeOut };
    /** Turns a paused repeating appointment on again. It books nothing by itself: appointment.recurring.materialize books its dates. */
    'appointment.recurring.activate': { input: RecurringRefIn; output: RecurringOut };
    /** Creates an appointment that repeats every day, week, two weeks or month for a customer, and books the dates of the booking window at once. It starts on a date and goes on until another one, for a number of appointments or with no end. The dates that did not fit come with their reason. first_booked and last_booked are the first and last dates booked (empty when none was); to is only the end of the booking window, never the last date of the repeating appointment. */
    'appointment.recurring.create': { input: RecurringCreateIn; output: MaterializeOut };
    /** Pauses a repeating appointment: it stops booking dates, and the appointments already booked stay. */
    'appointment.recurring.deactivate': { input: RecurringRefIn; output: RecurringOut };
    /** Deletes a repeating appointment; the appointments it already booked stay in the agenda. To stop it for a while, use appointment.recurring.deactivate. */
    'appointment.recurring.delete': { input: RecurringRefIn; output: RecurringDeletedOut };
    /** One repeating appointment, by its id, with its rule and its next date. With from_date it also says how many booked appointments an edit from that date would change, and how many it would leave alone: charged, with their check open at the till, or already started. */
    'appointment.recurring.get': { input: RecurringGetIn; output: RecurringDetailOut };
    /** Lists the repeating appointments with their customer, services, professional, rule and whether they are active. It filters by a name, by active or paused, by repetition and by professional. */
    'appointment.recurring.list': { input: RecurringListIn; output: RecurringPage };
    /** Books the dates of a repeating appointment that are not booked yet, within the booking window. At most 50 a run: run it again from next_from until there is none. A date that does not fit is skipped and comes with its reason; a date cancelled by hand is never booked again. first_booked and last_booked are the first and last dates booked; to is only the end of the booking window. */
    'appointment.recurring.materialize': { input: MaterializeIn; output: MaterializeOut };
    /** Changes a repeating appointment from one of its dates on: its time, length, repetition, weekday, professional or services. Before that date nothing changes. moves_to takes that date to another day, and the rest follow it. The booked ones that still fit the pattern move and the others are cancelled; the ones charged, with their check open, in progress or completed are left alone. What does not fit comes with its reason, and next_from is the date appointment.recurring.materialize goes on from. */
    'appointment.recurring.update': { input: RecurringUpdateIn; output: RecurringUpdatedOut };
    /** The booking rules of Appointments, and the business's time zone: default length, minimum notice, maximum advance and overlaps. Also the customer's cancellation policy, the hours the calendar shows, the minutes between free times and whether the customer's own bookings are confirmed by themselves. */
    'appointment.settings.get': { input: Record<string, never>; output: SettingsOut };
    /** Changes the booking rules of Appointments, such as the minimum notice or whether the customer's own bookings are confirmed by themselves. Only what is sent changes. */
    'appointment.settings.update': { input: SettingsIn; output: SettingsOut };
  }
}
