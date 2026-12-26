// Types of apps/appointment/schemas/blocked_times.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { DeletedOut, PageIn } from './fields';

export type BlockType = 'holiday' | 'vacation' | 'break' | 'lunch' | 'meeting' | 'maintenance' | 'other';

export interface BlockedTimeRepeat {
  frequency: 'daily' | 'weekly' | 'biweekly' | 'monthly';
  until: string;
}

export interface BlockedTimeOut {
  id: string;
  title: string;
  block_type: BlockType;
  start: string;
  end: string;
  all_day: boolean;
  staff_id: string | null;
  staff_name: string;
  reason: string;
  series_id: string | null;
  repeat: BlockedTimeRepeat | null;
}

export interface BlockedTimeListIn extends PageIn {
  date_from: string;
  date_to?: string | null;
  staff_id?: string | null;
}

export interface BlockedTimeCreateIn {
  title: string;
  block_type?: BlockType;
  start: string;
  end: string;
  all_day?: boolean;
  staff_id?: string | null;
  staff?: string | null;
  reason?: string;
  repeat?: BlockedTimeRepeat | null;
  /** The same on a retry, which answers with the block the first try made. */
  attempt_key?: string;
}

export interface BlockedTimeUpdateIn {
  id: string;
  title?: string | null;
  block_type?: BlockType | null;
  start?: string | null;
  end?: string | null;
  all_day?: boolean | null;
  staff_id?: string | null;
  staff?: string | null;
  reason?: string | null;
  scope?: 'one' | 'following';
  repeat?: BlockedTimeRepeat | null;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'appointment.blocked_time.list': { input: BlockedTimeListIn; output: Page<BlockedTimeOut> };
    'appointment.blocked_time.create': { input: BlockedTimeCreateIn; output: BlockedTimeOut };
    'appointment.blocked_time.update': { input: BlockedTimeUpdateIn; output: BlockedTimeOut };
    'appointment.blocked_time.delete': { input: { id: string; scope?: 'one' | 'following' }; output: DeletedOut };
  }
}
