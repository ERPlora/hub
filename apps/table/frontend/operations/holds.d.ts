// Types of apps/table/schemas/holds.py for the SDK; what they follow, in ./fields.d.ts.

export type HoldSource = 'manual' | 'reservation';
export type HoldStatus = 'held' | 'consumed' | 'released' | 'expired';

export interface HoldPlaceIn {
  table_id?: string | null;
  table?: string | null;
  zone?: string | null;
  source_ref: string;
  held_from: string;
  held_until: string;
  party_size?: number;
  label?: string;
}

export interface HoldByReservationIn {
  reservation_id: string;
}

export interface HoldReleaseIn {
  source?: HoldSource;
  source_ref: string;
}

export interface HoldOut {
  id: string;
  table_id: string;
  source: HoldSource;
  source_ref: string;
  held_from: string;
  held_until: string;
  party_size: number;
  label: string;
  status: HoldStatus;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'table.hold.by_reservation': { input: HoldByReservationIn; output: HoldOut };
    'table.hold.place': { input: HoldPlaceIn; output: HoldOut };
    'table.hold.release': { input: HoldReleaseIn; output: HoldOut };
  }
}
