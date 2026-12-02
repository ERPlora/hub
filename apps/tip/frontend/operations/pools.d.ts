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

declare module '@erplora/ui/sdk' {
  interface Operations {
    'tip.payout.due': { input: PendingIn; output: PendingOut };
  }
}
