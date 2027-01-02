// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface BookedOut {
  /** The appointment number the customer quotes. */
  number: string;
  /** pending (the business will confirm it), confirmed, in_progress, completed, cancelled or no_show (she did not turn up). */
  status: 'pending' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';
  /** When it starts, on the business's clock (ISO 8601 with its UTC offset). */
  start: string;
  /** When it ends, on the business's clock (ISO 8601 with its UTC offset). */
  end: string;
  /** The business's time zone (IANA), the clock of every time here. */
  timezone: string;
  /** Each service at the price it was booked at. */
  services: BookedServiceOut[];
  /** The services' names, joined by commas. */
  service_names: string;
  /** Who will attend her. */
  staff_name: string;
  /** What the customer reads now. */
  message: string;
  /** The customer's personal link token: shown once, never stored in clear. */
  token: string;
}

/** A service of a booking, at the price it was booked at. */
export interface BookedServiceOut {
  /** What the customer pays, in cents of the business's currency, tax included; empty when the business does not show prices. */
  price: number | null;
  /** How it is priced: fixed, hourly, from (a minimum), variable or free; empty when the business does not show prices. */
  pricing_type: 'fixed' | 'hourly' | 'from' | 'variable' | 'free' | null;
  /** The service's name when it was booked. */
  name: string;
}

export interface BookingListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Text in the number, the customer's name (and her phone or email, for whoever sees them), a service or the professional. */
  search?: string;
  /** Part of the appointment number (APT-…). */
  number?: string | null;
  /** Part of the customer's name. */
  customer_name?: string | null;
  /** Part of a service's name. */
  service?: string | null;
  /** Part of the professional's name. */
  staff_name?: string | null;
  /** Only this status: pending (waiting for the business to confirm it), confirmed, in_progress (being attended now), completed, cancelled or no_show (the customer did not turn up). */
  status?: 'pending' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'no_show' | null;
  /** Only bookings from this business day on (YYYY-MM-DD, in the business's time zone). */
  date_from?: string | null;
  /** Only bookings up to this business day (included; YYYY-MM-DD, in the business's time zone). */
  date_to?: string | null;
  /** Only the bookings of this professional, by their id in Staff. */
  staff_id?: string | null;
  /** Order by: booked_at (when it was booked, default), start, number, customer_name, staff_name or status. */
  sort?: 'booked_at' | 'start' | 'number' | 'customer_name' | 'staff_name' | 'status';
  /** asc or desc (default: the newest first). */
  dir?: 'asc' | 'desc';
}

export interface BookingOut {
  /** The appointment's id. */
  id: string;
  /** The appointment number (APT-YYYYMMDD-NNNN). */
  number: string;
  /** The customer's card id in Customers. */
  customer_id: string;
  /** Empty when the customer's data was erased. */
  customer_name: string;
  /** Phone, in international format. */
  customer_phone: string | null;
  /** Email. */
  customer_email: string | null;
  /** The professional's id in Staff; empty = nobody assigned. */
  staff_id: string | null;
  /** The professional's name; empty = nobody assigned. */
  staff_name: string;
  /** The services booked, in their order. */
  services: LineOut[];
  /** The services' names, joined by commas. */
  service_names: string;
  /** When it starts, on the business's clock (ISO 8601 with its UTC offset). */
  start: string;
  /** Its day apart, on the business's clock. */
  date: string;
  /** Its time apart, on the business's clock. */
  time: string;
  /** When it ends, on the business's clock (ISO 8601 with its UTC offset). */
  end: string;
  /** How long it lasts, in minutes. */
  duration_minutes: number;
  /** Its status: pending (waiting for the business to confirm it), confirmed, in_progress (being attended now), completed, cancelled or no_show (the customer did not turn up). */
  status: 'pending' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';
  /** The sum of its services' prices, in cents of the business's currency, with tax when its prices include it. */
  total: number;
  /** The customer's note. */
  notes: string;
  /** When it was booked, on the business's clock (ISO 8601 with its UTC offset). */
  booked_at: string;
  /** Booked on the public page (it has the customer's link). */
  via_page: boolean;
  /** The sale (ticket) that charged it in the till; empty = not charged. */
  sale_id: string | null;
  /** The check opened for it in the till while it is open; empty = none. */
  order_id: string | null;
  /** When it was cancelled (ISO 8601, UTC); empty = not cancelled. */
  cancelled_at: string | null;
  /** Why it was cancelled; empty = no reason given, or not cancelled. */
  cancellation_reason: string;
  /** True: the customer cancelled it herself, with her link. */
  cancelled_by_customer: boolean;
}

export interface BookingPage {
  /** The rows of this page. */
  rows: BookingRow[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface BookingRefIn {
  /** The booking's id (its appointment's id). */
  id?: string | null;
  /** The appointment number (APT-YYYYMMDD-NNNN). */
  number?: string | null;
  /** The customer as a person says it: her name (or part of it) or, for whoever sees them, her phone or her email. */
  customer?: string | null;
  /** With the customer: the business day of the booking (YYYY-MM-DD, in the business's time zone); empty = her next one. */
  date?: string | null;
}

/** An online booking as the inbox lists it: the appointment and how to reach the customer. */
export interface BookingRow {
  /** The appointment's id. */
  id: string;
  /** The appointment number (APT-YYYYMMDD-NNNN). */
  number: string;
  /** The customer's card id in Customers. */
  customer_id: string;
  /** Empty when the customer's data was erased. */
  customer_name: string;
  /** Phone, in international format. */
  customer_phone: string | null;
  /** Email. */
  customer_email: string | null;
  /** The professional's id in Staff; empty = nobody assigned. */
  staff_id: string | null;
  /** The professional's name; empty = nobody assigned. */
  staff_name: string;
  /** The services booked, in their order. */
  services: LineOut[];
  /** The services' names, joined by commas. */
  service_names: string;
  /** When it starts, on the business's clock (ISO 8601 with its UTC offset). */
  start: string;
  /** Its day apart, on the business's clock. */
  date: string;
  /** Its time apart, on the business's clock. */
  time: string;
  /** When it ends, on the business's clock (ISO 8601 with its UTC offset). */
  end: string;
  /** How long it lasts, in minutes. */
  duration_minutes: number;
  /** Its status: pending (waiting for the business to confirm it), confirmed, in_progress (being attended now), completed, cancelled or no_show (the customer did not turn up). */
  status: 'pending' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';
  /** The sum of its services' prices, in cents of the business's currency, with tax when its prices include it. */
  total: number;
  /** The customer's note. */
  notes: string;
  /** When it was booked, on the business's clock (ISO 8601 with its UTC offset). */
  booked_at: string;
  /** Booked on the public page (it has the customer's link). */
  via_page: boolean;
  /** The sale (ticket) that charged it in the till; empty = not charged. */
  sale_id: string | null;
  /** The check opened for it in the till while it is open; empty = none. */
  order_id: string | null;
}

export interface CancelIn {
  /** The booking's id (its appointment's id). */
  id?: string | null;
  /** The appointment number (APT-YYYYMMDD-NNNN). */
  number?: string | null;
  /** The customer as a person says it: her name (or part of it) or, for whoever sees them, her phone or her email. */
  customer?: string | null;
  /** With the customer: the business day of the booking (YYYY-MM-DD, in the business's time zone); empty = her next one. */
  date?: string | null;
  /** Why it is cancelled (optional; kept in its history). */
  reason?: string;
}

export interface DeletedOut {
  /** The deleted booking's id (its appointment's id). */
  id: string;
  /** Always true: the booking left the inbox and the diary (archived, not destroyed). */
  deleted: boolean;
}

export interface LineOut {
  /** The service's id in Services. */
  service_id: string;
  /** The service's name when it was booked. */
  name: string;
  /** Its price when it was booked, in cents of the business's currency, with tax when the business's prices include it. */
  price: number;
  /** How long it was booked for, in minutes. */
  duration_minutes: number;
}

export interface PageOut {
  /** The business's name, as erplora.com registered it; empty in a demo. */
  business_name: string;
  /** The privacy policy the booking form links to. */
  privacy_policy_url: string;
  /** Where the business's own address serves its logo; empty = none. */
  logo_url: string;
  /** The page's own title, or «Book an appointment» in the visitor's language. */
  title: string;
  /** The text at the top of the page; empty = none. */
  welcome_message: string;
  /** The page's colour, as #RRGGBB. */
  primary_color: string;
  /** True: the customer must leave her email to book. */
  require_email: boolean;
  /** True: the customer may choose the professional. */
  allow_staff_selection: boolean;
  /** True: the customer may leave a note with her booking. */
  allow_notes: boolean;
  /** The cancellation policy the customer reads; empty = none. */
  cancellation_policy: string;
  /** Minutes ahead she must book. */
  min_booking_notice: number;
  /** Days ahead she may book; 0 = no limit. */
  max_advance_booking: number;
  /** True: the customer may cancel her booking with her link. */
  allow_customer_cancellation: boolean;
  /** Hours before the start she may still cancel it with her link. */
  cancellation_notice_hours: number;
  /** The business's time zone (IANA), the clock of every time here. */
  timezone: string;
}

export interface ProfessionalOut {
  /** The professional's id in Staff. */
  id: string;
  /** The professional's name. */
  name: string;
}

/** Who may do a service, with what it costs and lasts with them. */
export interface ProfessionalTermsOut {
  /** What the customer pays, in cents of the business's currency, tax included; empty when the business does not show prices. */
  price: number | null;
  /** How it is priced: fixed, hourly, from (a minimum), variable or free; empty when the business does not show prices. */
  pricing_type: 'fixed' | 'hourly' | 'from' | 'variable' | 'free' | null;
  /** How long it lasts, in minutes; empty when the business does not show durations. */
  duration_minutes: number | null;
  /** The professional's id in Staff. */
  id: string;
  /** The professional's name. */
  name: string;
}

export interface PublicBookIn {
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** The services to book (1 to 5), in order, by their ids as online_booking.public.services lists them. */
  service_ids: string[];
  /** The professional chosen, by their id; empty = anybody free then. */
  staff_id?: string | null;
  /** When it starts: the business's wall-clock date and time (2030-03-05 10:00), one of the free times of online_booking.public.slots. */
  start: string;
  /** The customer's full name. */
  name: string;
  /** Her mobile, as typed; saved in international format. */
  phone: string;
  /** Her email (required when the business asks for it). */
  email?: string;
  /** A note for the business (when it allows notes). */
  notes?: string;
}

export interface PublicBookingOut {
  /** The business's name, as erplora.com registered it; empty in a demo. */
  business_name: string;
  /** Where the business's own address serves its logo; empty = none. */
  logo_url: string;
  /** The appointment number the customer quotes. */
  number: string;
  /** pending (the business will confirm it), confirmed, in_progress, completed, cancelled or no_show (she did not turn up). */
  status: 'pending' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';
  /** When it starts, on the business's clock (ISO 8601 with its UTC offset). */
  start: string;
  /** When it ends, on the business's clock (ISO 8601 with its UTC offset). */
  end: string;
  /** The business's time zone (IANA), the clock of every time here. */
  timezone: string;
  /** Each service at the price it was booked at. */
  services: BookedServiceOut[];
  /** The services' names, joined by commas. */
  service_names: string;
  /** Who will attend her. */
  staff_name: string;
  /** She may still cancel it from the link. */
  can_cancel: boolean;
  /** Until when she may cancel it, on the business's clock; empty = she may not. */
  cancel_until: string | null;
  /** The business's cancellation policy; empty = none. */
  cancellation_policy: string;
}

export interface PublicCancelIn {
  /** The token of the customer's personal link, as online_booking.public.book answered it. */
  token: string;
  /** Why she cancels (optional). */
  reason?: string;
}

/** With no preference of professional: its price is «from» the lowest when they do not all charge the same. */
export interface PublicServiceOut {
  /** What the customer pays, in cents of the business's currency, tax included; empty when the business does not show prices. */
  price: number | null;
  /** How it is priced: fixed, hourly, from (a minimum), variable or free; empty when the business does not show prices. */
  pricing_type: 'fixed' | 'hourly' | 'from' | 'variable' | 'free' | null;
  /** How long it lasts, in minutes; empty when the business does not show durations. */
  duration_minutes: number | null;
  /** The service's id in Services. */
  id: string;
  /** The service's name. */
  name: string;
  /** Its short description, else its description; empty = none. */
  description: string;
  /** Its category's name; empty without one. */
  category: string;
  /** Who may do it, with their own price and length; empty when the business does not let the customer choose. */
  professionals: ProfessionalTermsOut[];
}

export interface PublicServicePage {
  /** The rows of this page. */
  rows: PublicServiceOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface PublicServicesIn {
  /** How many services to return (1 to 100). */
  limit?: number;
  /** How many to skip. */
  offset?: number;
  /** Part of the service's or its category's name. */
  search?: string;
}

export interface PublicSlotOut {
  /** When it starts, on the business's clock (ISO 8601 with its UTC offset). */
  start: string;
  /** When it ends, on the business's clock (ISO 8601 with its UTC offset). */
  end: string;
  /** Who is free then; empty when the business does not let the customer choose. */
  professionals: ProfessionalOut[];
}

export interface PublicSlotsIn {
  /** The services to book (1 to 5), in order, by their ids as online_booking.public.services lists them. */
  service_ids: string[];
  /** The business day (YYYY-MM-DD, in the business's time zone). */
  date: string;
  /** The professional chosen, by their id; empty = anybody who does them. */
  staff_id?: string | null;
}

export interface PublicSlotsOut {
  /** The business day asked for (YYYY-MM-DD). */
  date: string;
  /** The business's time zone (IANA), the clock of every time here. */
  timezone: string;
  /** How long the services chosen last together, in minutes. */
  duration_minutes: number;
  /** The free times of that day, earliest first; empty = none. */
  slots: PublicSlotOut[];
}

/** Only what is sent changes, all of it or nothing; the rules are the diary's (Citas). */
export interface SettingsIn {
  /** The public page takes bookings. */
  is_enabled?: boolean | null;
  /** The page's title; empty: its usual title, in the visitor's language. */
  page_title?: string | null;
  /** The text at the top of the page. */
  welcome_message?: string | null;
  /** The page's colour, as #RRGGBB. */
  primary_color?: string | null;
  /** The customer must leave her email. */
  require_email?: boolean | null;
  /** How many upcoming online bookings one mobile may hold at once (1 to 50). */
  max_upcoming_per_customer?: number | null;
  /** The customer may choose the professional. */
  allow_staff_selection?: boolean | null;
  /** The customer may leave a note. */
  allow_notes?: boolean | null;
  /** What the customer reads once she has booked; empty = the page's own. */
  confirmation_message?: string | null;
  /** The cancellation policy the customer reads. */
  cancellation_policy?: string | null;
  /** Diary rule: minutes ahead the customer must book (0 to 10080). */
  min_booking_notice?: number | null;
  /** Diary rule: days ahead one may book; 0 = no limit. */
  max_advance_booking?: number | null;
  /** Diary rule: minutes between free times (5 to 240). */
  slot_interval?: number | null;
  /** Diary rule: the customer's bookings are born confirmed (false: pending, to review). */
  auto_confirm_online?: boolean | null;
  /** Diary rule: the customer may cancel her booking. */
  allow_customer_cancellation?: boolean | null;
  /** Diary rule: hours before the start she may still cancel (0 to 720). */
  cancellation_notice_hours?: number | null;
}

/** The page's own settings and the diary's booking rules it applies, as saved. */
export interface SettingsOut {
  /** True: the public page takes bookings. */
  is_enabled: boolean;
  /** The page's title; empty = its usual one. */
  page_title: string;
  /** The text at the top of the page. */
  welcome_message: string;
  /** The page's colour, as #RRGGBB. */
  primary_color: string;
  /** True: the customer must leave her email. */
  require_email: boolean;
  /** Upcoming online bookings one mobile may hold at once. */
  max_upcoming_per_customer: number;
  /** True: the customer may choose the professional. */
  allow_staff_selection: boolean;
  /** True: the customer may leave a note. */
  allow_notes: boolean;
  /** What the customer reads once booked; empty = the page's own. */
  confirmation_message: string;
  /** The cancellation policy the customer reads. */
  cancellation_policy: string;
  /** Diary rule: minutes ahead the customer must book. */
  min_booking_notice: number;
  /** Diary rule: days ahead one may book; 0 = no limit. */
  max_advance_booking: number;
  /** Diary rule: minutes between free times. */
  slot_interval: number;
  /** Diary rule: true = online bookings are born confirmed, else pending. */
  auto_confirm_online: boolean;
  /** Diary rule: true = the customer may cancel with her link. */
  allow_customer_cancellation: boolean;
  /** Diary rule: hours before the start she may still cancel. */
  cancellation_notice_hours: number;
  /** The business's time zone (IANA). */
  timezone: string;
}

export interface TokenIn {
  /** The token of the customer's personal link, as online_booking.public.book answered it. */
  token: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** Cancels (or declines) an online booking not yet charged, with an optional reason: its time becomes free again and it stays in the diary as cancelled. It is named by its id, its number or the customer and the day. Unlike online_booking.booking.delete, its history keeps who cancelled it and why. */
    'online_booking.booking.cancel': { input: CancelIn; output: BookingOut };
    /** Marks a confirmed or in-progress online booking as completed, named by its id, its number or the customer and the day. It does not charge it: charging is done in the till. */
    'online_booking.booking.complete': { input: BookingRefIn; output: BookingOut };
    /** Confirms a pending online booking, named by its id, its number or the customer and the day: its appointment in the diary becomes confirmed. The diary confirms it with its own rules and the caller's permission on Appointments too; one no longer pending is refused. */
    'online_booking.booking.confirm': { input: BookingRefIn; output: BookingOut };
    /** Deletes an online booking from the inbox and the diary (archived, not destroyed), named by its id, its number or the customer and the day. One in progress, completed or charged is refused. Cancelling it (online_booking.booking.cancel) keeps its history and is usually what is wanted. */
    'online_booking.booking.delete': { input: BookingRefIn; output: DeletedOut };
    /** One online booking with its services, customer contact and cancellation, by its id, its number (APT-…) or the customer and the business day. Without a day, the customer's next pending or confirmed one. Words that fit several bookings answer 409 naming them, so that one is picked by its number; none, 404. */
    'online_booking.booking.get': { input: BookingRefIn; output: BookingOut };
    /** Lists the online bookings (the diary's appointments whose origin is online booking), the newest booked first, in pages of up to 100. Searches by number, customer (her phone or email only for whoever sees customers' contact details), service or professional, and filters by status, business days or professional; one booking alone is online_booking.booking.get. */
    'online_booking.booking.list': { input: BookingListIn; output: BookingPage };
    /** Records that the customer of a pending or confirmed online booking did not turn up, once its time has passed, and frees its time. It is named by its id, its number or the customer and the day; before its time, or in another status, it is refused. */
    'online_booking.booking.no_show': { input: BookingRefIn; output: BookingOut };
    /** Books an appointment from the public booking page as the customer: services, a professional or anybody free, one of the free times, her name and her mobile. It answers the appointment number, its status (confirmed, or pending when the business confirms by hand) and her personal link token, shown only once. The same attempt_key again answers the same booking; too many bookings from one device or for the business in an hour answer 429. */
    'online_booking.public.book': { input: PublicBookIn; output: BookedOut };
    /** The booking behind a customer's personal link, as she sees it: its number, status, time, services and professional, and until when she may cancel it. Each service comes at the price it was booked at. It never names the customer; a link that does not exist or was revoked answers 404. */
    'online_booking.public.booking': { input: TokenIn; output: PublicBookingOut };
    /** Cancels the booking behind a customer's personal link as the customer herself, under the business's cancellation policy. The policy says whether she may and how many hours ahead. Its time becomes free again, its history says the customer asked for it, and it answers the booking as the link now shows it. */
    'online_booking.public.cancel': { input: PublicCancelIn; output: PublicBookingOut };
    /** What the public booking page shows before a customer books: whose business it is, its title, texts and colour, and the booking rules she must know. Whose business it is comes as its name, its logo and its privacy policy. While the page does not take bookings it answers 404. */
    'online_booking.public.page': { input: Record<string, never>; output: PageOut };
    /** The services the public booking page offers, by category, with what the customer pays and how long each lasts when the business shows it. Only the active services, bookable in the diary and marked for online booking. With the choice of professional on, each one lists who does it with their own price and length. The search goes by the service's or its category's name; a service's free times are online_booking.public.slots. */
    'online_booking.public.services': { input: PublicServicesIn; output: PublicServicePage };
    /** The free times of one business day for the services chosen on the public booking page, with the professional chosen or with anybody who does them all. The services' ids come from online_booking.public.services; each time says who is free then when the customer may choose, and is booked with online_booking.public.book. */
    'online_booking.public.slots': { input: PublicSlotsIn; output: PublicSlotsOut };
    /** The booking page's settings and the diary's booking rules it applies, as saved: what online_booking.settings.update changes. The page's own: on or off, title, texts, colour, email required, choice of professional, notes and upcoming bookings per mobile. The rules are the Appointments diary's: minimum notice, furthest advance, slot interval, automatic confirmation and whether and how far ahead the customer may cancel. */
    'online_booking.settings.get': { input: Record<string, never>; output: SettingsOut };
    /** Changes the booking page's settings and the diary's booking rules it applies: only the fields sent change, all of them or none. A rule is changed by the Appointments diary, with the caller's permission on its settings too. */
    'online_booking.settings.update': { input: SettingsIn; output: SettingsOut };
  }
}
