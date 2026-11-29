// Types of apps/reservation/schemas/blocked_dates.py for the SDK; what they follow, in ./fields.d.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { DeletedOut, PageIn } from './fields';

export interface BlockedDateListIn extends PageIn {
  date_from?: string;
  date_to?: string;
  is_full_day?: boolean;
  sort?: string;
}

export interface BlockedDateIn {
  date: string;
  reason?: string;
  is_full_day?: boolean;
  blocked_from?: string | null;
  blocked_until?: string | null;
}

export interface BlockedDateRefIn {
  id?: string | null;
  date?: string | null;
}

export interface BlockedDateOut {
  id: string;
  date: string;
  reason: string;
  is_full_day: boolean;
  blocked_from: string | null;
  blocked_until: string | null;
}

export interface BlockedDateDetailOut extends BlockedDateOut {
  label: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'reservation.blocked_date.list': { input: BlockedDateListIn; output: Page<BlockedDateOut> };
    'reservation.blocked_date.get': { input: BlockedDateRefIn; output: BlockedDateDetailOut };
    'reservation.blocked_date.create': { input: BlockedDateIn; output: BlockedDateOut };
    'reservation.blocked_date.delete': { input: BlockedDateRefIn; output: DeletedOut };
  }
}
