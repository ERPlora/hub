// Types of apps/reservation/schemas/waitlist.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { DeletedOut, PageIn } from './fields';
import type { ReservationOut } from './reservations';

export interface WaitlistListIn extends PageIn {
  search?: string;
  date_from?: string;
  date_to?: string;
  is_contacted?: boolean;
  is_converted?: boolean;
  guest_name?: string;
  guest_phone?: string;
  sort?: string;
}

export interface WaitlistIn {
  customer_id?: string | null;
  customer?: string | null;
  guest_name?: string;
  guest_phone?: string;
  guest_email?: string;
  date: string;
  preferred_time: string;
  party_size: number;
  notes?: string;
  /** The same on a retry, which answers with the entry the first try made. */
  attempt_key?: string;
}

export interface WaitlistRefIn {
  id?: string | null;
  guest?: string | null;
  day?: string | null;
}

export interface WaitlistConvertIn extends WaitlistRefIn {
  overbook?: boolean;
}

export interface WaitlistPatchIn extends WaitlistRefIn {
  is_contacted?: boolean;
  notes?: string;
}

export interface WaitlistOut {
  id: string;
  customer_id: string | null;
  guest_name: string;
  guest_phone: string | null;
  guest_email: string | null;
  date: string;
  preferred_time: string;
  party_size: number;
  notes: string;
  is_contacted: boolean;
  contacted_at: string | null;
  is_converted: boolean;
  reservation_id: string | null;
  created_at: string;
}

export interface WaitlistDetailOut extends WaitlistOut {
  label: string;
}

export interface ConvertedOut {
  entry: WaitlistOut;
  reservation: ReservationOut;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'reservation.waitlist.list': { input: WaitlistListIn; output: Page<WaitlistOut> };
    'reservation.waitlist.get': { input: WaitlistRefIn; output: WaitlistDetailOut };
    'reservation.waitlist.create': { input: WaitlistIn; output: WaitlistOut };
    'reservation.waitlist.update': { input: WaitlistPatchIn; output: WaitlistOut };
    'reservation.waitlist.convert': { input: WaitlistConvertIn; output: ConvertedOut };
    'reservation.waitlist.delete': { input: WaitlistRefIn; output: DeletedOut };
  }
}
