// Types of apps/table/schemas/holds.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { PageIn } from './fields';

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

export interface HoldListIn extends PageIn {
  table?: string;
  zone?: string;
  label?: string;
  day?: string;
}

export interface HoldByReservationIn {
  reservation_id: string;
}

export interface HoldRefIn {
  source?: HoldSource;
  source_ref: string;
}

export type HoldReleaseIn = HoldRefIn;

/** The hold still on that a release takes by its reference, named as the assistant's card names it. */
export interface HoldFoundOut {
  id: string;
  label: string;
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

export interface HoldListedOut extends HoldOut {
  table_label: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'table.hold.list': { input: HoldListIn; output: Page<HoldListedOut> };
    'table.hold.by_reservation': { input: HoldByReservationIn; output: HoldOut };
    'table.hold.find': { input: HoldRefIn; output: HoldFoundOut };
    'table.hold.place': { input: HoldPlaceIn; output: HoldOut };
    'table.hold.release': { input: HoldReleaseIn; output: HoldOut };
  }
}
