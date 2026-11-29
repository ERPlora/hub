// Types of apps/appointment/schemas/blocked_times.py for the SDK; what they follow, in ./fields.d.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { DeletedOut, PageIn } from './fields';

export type BlockType = 'holiday' | 'vacation' | 'break' | 'maintenance' | 'other';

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
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'appointment.blocked_time.list': { input: BlockedTimeListIn; output: Page<BlockedTimeOut> };
    'appointment.blocked_time.create': { input: BlockedTimeCreateIn; output: BlockedTimeOut };
    'appointment.blocked_time.delete': { input: { id: string }; output: DeletedOut };
  }
}
