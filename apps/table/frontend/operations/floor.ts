// Types of apps/table/schemas/floor.py for the SDK; what they follow, in ./fields.ts.
import type { ShownTableStatus, TableShape, TableStatus } from './fields';

export interface HoldShownOut {
  label: string;
  erased: boolean;
  held_from: string;
  held_until: string;
  party_size: number;
  reserving: boolean;
}

/** A reservation whose hold paints the table Reserved right now: seating it says whether the party is its own. */
export interface ReservationShownOut {
  reservation_id: string;
  label: string;
  erased: boolean;
  held_from: string;
  party_size: number;
}

export interface TableCheckOut {
  id: string;
  order_id: string | null;
  guests_count: number;
  opened_at: string;
  waiter_name: string;
  customer_id: string | null;
  customer_name: string | null;
  split_from_id: string | null;
}

export interface TableOut {
  id: string;
  number: string;
  /** Its number with its zone, in the reader's language: «5 (Terrace)». */
  label: string;
  name: string;
  capacity: number;
  shape: TableShape;
  status: TableStatus;
  blocked: boolean;
  is_active: boolean;
  zone_id: string | null;
  zone_name: string | null;
  in_service: boolean;
  shown_status: ShownTableStatus;
  position_x: number;
  position_y: number;
  width: number;
  height: number;
  guests: number | null;
  since: string | null;
  waiter_name: string;
  checks: TableCheckOut[];
  hold: HoldShownOut | null;
  /** The reservations painting it Reserved right now, earliest first. */
  reservations: ReservationShownOut[];
  /** What is left to charge on all its open checks, in cents of the business's currency, while occupied (0 until
   *  something is ordered); null when nobody sits at it. */
  amount: number | null;
  /** One of its open checks has had its bill printed; false when nobody sits at it. */
  bill_requested: boolean;
}

export interface TablesOut {
  rows: TableOut[];
}
