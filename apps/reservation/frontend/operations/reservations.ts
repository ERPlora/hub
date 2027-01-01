// Types of apps/reservation/schemas/reservations.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { DeletedOut, NoInput, PageIn } from './fields';

export type ReservationStatus = 'pending' | 'confirmed' | 'seated' | 'completed' | 'cancelled' | 'no_show';
export type ReservationSource = 'phone' | 'in_person' | 'waitlist' | 'whatsapp' | 'online';
export type BookingSource = 'phone' | 'in_person' | 'whatsapp' | 'online';

export interface ReservationListIn extends PageIn {
  search?: string;
  date_from?: string;
  date_to?: string;
  status?: ReservationStatus;
  upcoming?: boolean;
  table_id?: string;
  customer_id?: string;
  guest_name?: string;
  guest_phone?: string;
  time?: string;
  party_size_from?: number;
  party_size_to?: number;
  /** A column, `-` first for descending (`starts_at` = day and time). */
  sort?: string;
}

export interface ReservationRefIn {
  id?: string | null;
  guest?: string | null;
  day?: string | null;
}

export interface ReservationIn {
  customer_id?: string | null;
  customer?: string | null;
  guest_name?: string;
  guest_phone?: string;
  guest_email?: string;
  date: string;
  time: string;
  party_size: number;
  duration_minutes?: number | null;
  table_id?: string | null;
  table?: string | null;
  zone?: string | null;
  source?: BookingSource;
  notes?: string;
  internal_notes?: string;
  overbook?: boolean;
  /** The same on a retry, which answers with the reservation the first try made. */
  attempt_key?: string;
}

export interface ReservationPatchIn extends ReservationRefIn {
  guest_name?: string;
  guest_phone?: string;
  guest_email?: string;
  date?: string;
  time?: string;
  party_size?: number;
  duration_minutes?: number;
  table_id?: string | null;
  table?: string | null;
  zone?: string | null;
  no_table?: boolean;
  notes?: string;
  internal_notes?: string;
  overbook?: boolean;
  on_behalf_of?: string | null;
}

export interface CancelIn extends ReservationRefIn {
  reason?: string;
  on_behalf_of?: string | null;
}

export interface ReservationOut {
  id: string;
  customer_id: string | null;
  /** Empty once the customer's data was erased («Deleted customer»). */
  guest_name: string;
  guest_phone: string | null;
  guest_email: string | null;
  date: string;
  time: string;
  end_time: string;
  /** Its day ready to say, in the caller's language («martes, 5 de marzo de 2030»). */
  date_label: string;
  /** Its hour ready to say, in the caller's language on the business's clock («9:30 PM», «21:30»). */
  time_label: string;
  duration_minutes: number;
  party_size: number;
  table_id: string | null;
  /** «5 (Terrace)»; empty without a table. */
  table_label: string;
  table_capacity: number | null;
  status: ReservationStatus;
  source: ReservationSource;
  /** How it was booked, in the caller's language (what a download writes). */
  source_label: string;
  notes: string;
  internal_notes: string;
  /** «unconfirmed» = released by the book. */
  cancellation_reason: string;
  confirmed_at: string | null;
  seated_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  no_show_at: string | null;
  table_session_id: string | null;
  waitlist_entry_id: string | null;
  created_at: string;
  updated_at: string;
}

/** Seating also says whether the party's check is open at its table: not when it had already sat down and left. */
export interface ReservationSeatedOut extends ReservationOut {
  check_open: boolean;
}

/** A read by id also says the words the book names it by, in the caller's language (the assistant's card says them). */
export interface ReservationDetailOut extends ReservationOut {
  label: string;
}

export interface ReleasedOut {
  released: number;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'reservation.reservation.list': { input: ReservationListIn; output: Page<ReservationOut> };
    'reservation.reservation.get': { input: ReservationRefIn; output: ReservationDetailOut };
    'reservation.reservation.create': { input: ReservationIn; output: ReservationOut };
    'reservation.reservation.update': { input: ReservationPatchIn; output: ReservationOut };
    'reservation.reservation.confirm': { input: ReservationRefIn; output: ReservationOut };
    'reservation.reservation.seat': { input: ReservationRefIn; output: ReservationSeatedOut };
    'reservation.reservation.complete': { input: ReservationRefIn; output: ReservationOut };
    'reservation.reservation.cancel': { input: CancelIn; output: ReservationOut };
    'reservation.reservation.no_show': { input: ReservationRefIn; output: ReservationOut };
    'reservation.reservation.delete': { input: ReservationRefIn; output: DeletedOut };
    'reservation.reservation.release_unconfirmed': { input: NoInput; output: ReleasedOut };
  }
}
