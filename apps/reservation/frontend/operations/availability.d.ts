// Types of apps/reservation/schemas/availability.py for the SDK; what they follow, in ./fields.d.ts.
import type { BlockedDateOut } from './blocked_dates';

export interface DayIn {
  date?: string | null;
}

export interface SpanOut {
  /** Wall clock, no zone (`2026-10-15T13:00:00`). */
  start: string;
  end: string;
}

export interface SlotLoadOut {
  id: string;
  start_time: string;
  end_time: string;
  max_reservations: number;
  max_covers: number | null;
  reserved: number;
  covers: number;
  available: number;
  full: boolean;
  in_hours: boolean;
}

export interface DayOut {
  date: string;
  today: string;
  timezone: string;
  closed: boolean;
  blocks: BlockedDateOut[];
  hours_restricted: boolean;
  spans: SpanOut[];
  slots: SlotLoadOut[];
  reservations: number;
  covers: number;
}

export interface TablesIn {
  date: string;
  time: string;
  duration_minutes?: number | null;
  party_size?: number | null;
  exclude_id?: string | null;
  search?: string;
}

export interface FreeTableOut {
  id: string;
  number: string;
  label: string;
  zone_name: string;
  capacity: number;
  fits: boolean;
  free: boolean;
  taken_from: string | null;
  taken_until: string | null;
}

export interface FreeTablesOut {
  rows: FreeTableOut[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'reservation.availability.day': { input: DayIn; output: DayOut };
    'reservation.availability.tables': { input: TablesIn; output: FreeTablesOut };
  }
}
