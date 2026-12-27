// Types of the online booking app's operations for the SDK (`useLive`, `useCommand`), from
// apps/online_booking/schemas.py. Written by hand, as `frontend/sdk-types.ts` is: nothing generates them from
// `/api/openapi.json`. Keep it in step with schemas.py and with `frontend/generated/operations.json`. One input per
// operation (ninja's parity): no path parameters. Times come on the business's clock with their offset
// (`2030-03-05T10:00:00+01:00`); days are `YYYY-MM-DD`.
import type { Page } from '../../../frontend/sdk-types';
import type { PricingType } from '../../service/frontend/operations/catalog';

export type SortDir = 'asc' | 'desc';
export type BookingStatus = 'pending' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';
export type BookingSort = 'booked_at' | 'start' | 'number' | 'customer_name' | 'staff_name' | 'status';

export interface NoIn {
  [key: string]: never;
}

// ── The inbox ──────────────────────────────────────────────────────────────────────────────────

export interface BookingListIn {
  limit?: number;
  offset?: number;
  search?: string;
  number?: string;
  customer_name?: string;
  service?: string;
  staff_name?: string;
  status?: BookingStatus;
  date_from?: string;
  date_to?: string;
  staff_id?: string;
  sort?: BookingSort;
  dir?: SortDir;
}

/** A booking by id, number, or the customer (name, phone or email) and the day. */
export interface BookingRefIn {
  id?: string;
  number?: string;
  customer?: string;
  date?: string;
}

export interface CancelIn extends BookingRefIn {
  reason?: string;
}

export interface LineOut {
  service_id: string;
  name: string;
  price: number;
  duration_minutes: number;
}

export interface BookingRow {
  id: string;
  number: string;
  customer_id: string;
  customer_name: string;
  customer_phone: string | null;
  customer_email: string | null;
  staff_id: string | null;
  staff_name: string;
  services: LineOut[];
  service_names: string;
  start: string;
  /** Its day apart, on the business’s clock (`YYYY-MM-DD`). */
  date: string;
  /** Its time apart, on the business’s clock (`HH:MM:SS`). */
  time: string;
  end: string;
  duration_minutes: number;
  status: BookingStatus;
  total: number;
  notes: string;
  booked_at: string;
  via_page: boolean;
  sale_id: string | null;
  order_id: string | null;
}

export interface BookingOut extends BookingRow {
  cancelled_at: string | null;
  cancellation_reason: string;
  cancelled_by_customer: boolean;
}

export interface DeletedOut {
  id: string;
  deleted: boolean;
}

// ── Settings ───────────────────────────────────────────────────────────────────────────────────

export interface SettingsOut {
  is_enabled: boolean;
  page_title: string;
  welcome_message: string;
  primary_color: string;
  require_email: boolean;
  max_upcoming_per_customer: number;
  allow_staff_selection: boolean;
  allow_notes: boolean;
  confirmation_message: string;
  cancellation_policy: string;
  min_booking_notice: number;
  max_advance_booking: number;
  slot_interval: number;
  auto_confirm_online: boolean;
  allow_customer_cancellation: boolean;
  cancellation_notice_hours: number;
  timezone: string;
}

/** Only what is sent changes, all of it or nothing. */
export type SettingsIn = Partial<Omit<SettingsOut, 'timezone'>>;

// ── The public page ────────────────────────────────────────────────────────────────────────────

export interface PageOut {
  business_name: string;
  privacy_policy_url: string;
  title: string;
  welcome_message: string;
  primary_color: string;
  logo_url: string;
  require_email: boolean;
  allow_staff_selection: boolean;
  allow_notes: boolean;
  cancellation_policy: string;
  min_booking_notice: number;
  max_advance_booking: number;
  allow_customer_cancellation: boolean;
  cancellation_notice_hours: number;
  timezone: string;
}

export interface PublicServicesIn {
  limit?: number;
  offset?: number;
  search?: string;
}

export interface ProfessionalOut {
  id: string;
  name: string;
}

/** What a service costs and how it is priced; both empty when the business hides its prices. */
export interface ServicePrice {
  price: number | null;
  pricing_type: PricingType | null;
}

export interface ServiceTerms extends ServicePrice {
  duration_minutes: number | null;
}

/** Its own terms are those with no preference of professional. */
export interface PublicServiceOut extends ServiceTerms {
  id: string;
  name: string;
  description: string;
  category: string;
  professionals: (ProfessionalOut & ServiceTerms)[];
}

export interface BookedServiceOut extends ServicePrice {
  name: string;
}

export interface PublicSlotsIn {
  service_ids: string[];
  date: string;
  staff_id?: string;
}

export interface PublicSlotOut {
  start: string;
  end: string;
  professionals: ProfessionalOut[];
}

export interface PublicSlotsOut {
  date: string;
  timezone: string;
  duration_minutes: number;
  slots: PublicSlotOut[];
}

export interface PublicBookIn {
  service_ids: string[];
  staff_id?: string;
  start: string;
  name: string;
  phone: string;
  email?: string;
  notes?: string;
  website?: string;
  /** The same on a retry, which answers with the booking the first try made. */
  attempt_key?: string;
  /** What the page showed of each service, in order: one that costs or lasts otherwise now books nothing. */
  shown_terms?: ServiceTerms[];
}

export interface BookedOut {
  number: string;
  status: BookingStatus;
  start: string;
  end: string;
  timezone: string;
  services: BookedServiceOut[];
  service_names: string;
  staff_name: string;
  message: string;
  token: string;
}

export interface TokenIn {
  token: string;
}

export interface PublicCancelIn extends TokenIn {
  reason?: string;
}

export interface PublicBookingOut {
  business_name: string;
  logo_url: string;
  number: string;
  status: BookingStatus;
  start: string;
  end: string;
  timezone: string;
  services: BookedServiceOut[];
  service_names: string;
  staff_name: string;
  can_cancel: boolean;
  cancel_until: string | null;
  cancellation_policy: string;
}

// Services' hand-written `ServicePatchIn` lacks a field its server takes (`allow_online_booking`, schemas/catalog.py):
// the settings' «Online booking» switch sends it. Augmented here until Services' types say it.
declare module '../../service/frontend/operations/catalog' {
  interface ServicePatchIn {
    allow_online_booking?: boolean;
  }
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'online_booking.booking.list': { input: BookingListIn; output: Page<BookingRow> };
    'online_booking.booking.get': { input: BookingRefIn; output: BookingOut };
    'online_booking.booking.confirm': { input: BookingRefIn; output: BookingOut };
    'online_booking.booking.complete': { input: BookingRefIn; output: BookingOut };
    'online_booking.booking.no_show': { input: BookingRefIn; output: BookingOut };
    'online_booking.booking.cancel': { input: CancelIn; output: BookingOut };
    'online_booking.booking.delete': { input: BookingRefIn; output: DeletedOut };
    'online_booking.settings.get': { input: NoIn; output: SettingsOut };
    'online_booking.settings.update': { input: SettingsIn; output: SettingsOut };
    'online_booking.public.page': { input: NoIn; output: PageOut };
    'online_booking.public.services': { input: PublicServicesIn; output: Page<PublicServiceOut> };
    'online_booking.public.slots': { input: PublicSlotsIn; output: PublicSlotsOut };
    'online_booking.public.booking': { input: TokenIn; output: PublicBookingOut };
    'online_booking.public.book': { input: PublicBookIn; output: BookedOut };
    'online_booking.public.cancel': { input: PublicCancelIn; output: PublicBookingOut };
  }
}
