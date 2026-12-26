// Types of apps/tip/schemas/pools.py for the SDK. Money is whole cents.

export interface PendingIn {
  member_id?: string | null;
}

export interface PendingRowOut {
  member_id: string;
  member_name: string;
  owed: number;
  paid: number;
  /** Negative when they declared more than was left to them. */
  pending: number;
}

export interface PendingOut {
  rows: PendingRowOut[];
  /** What is still to pay those people; the negative ones do not subtract. */
  pending: number;
}

export interface PoolDayIn {
  day: string;
}

export interface PoolShareOut {
  member_id: string;
  member_name: string;
  role_name: string;
  worked_seconds: number | null;
  tips: number;
  declared: number;
  gives: number;
  receives: number;
  total: number;
}

export interface PoolOut {
  id: string | null;
  day: string;
  settled: boolean;
  settled_at: string | null;
  settled_by: string;
  /** The platform did it, not a person. */
  settled_by_platform: boolean;
  /** Tips of that day are paid out already: it can be neither reopened nor approved. */
  paid: boolean;
  rows: PoolShareOut[];
  tips: number;
  declared: number;
  unassigned: number;
}

export type PayoutWay = 'cash' | 'other';

/** `attempt_key`: the same on a retry, which answers with the payout the first try made. */
export interface PayoutIn {
  member_id: string;
  /** None: all that is pending. */
  amount?: number | null;
  way: PayoutWay;
  attempt_key?: string;
}

export interface PayoutOut {
  id: string;
  member_id: string;
  member_name: string;
  amount: number;
  way: PayoutWay;
  session_id: string | null;
  pending: number;
  created_at: string;
  created_by: string;
  /** The platform did it, not a person. */
  by_platform: boolean;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'tip.payout.due': { input: PendingIn; output: PendingOut };
    'tip.payout.add': { input: PayoutIn; output: PayoutOut };
    'tip.pool.get': { input: PoolDayIn; output: PoolOut };
    'tip.pool.settle': { input: PoolDayIn; output: PoolOut };
    'tip.pool.reopen': { input: PoolDayIn; output: PoolOut };
  }
}
