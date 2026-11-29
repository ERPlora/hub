// Types of apps/service/schemas/sessions.py for the SDK; what they follow, in ./fields.d.ts.

export type SessionStatus = 'held' | 'consumed' | 'released' | 'expired' | 'returned';

export interface SessionRefIn {
  id: string;
}

export interface SessionDetailOut {
  id: string;
  grant_id: string;
  package_id: string;
  package_name: string;
  customer_id: string;
  service_id: string | null;
  status: SessionStatus;
  order_line_id: string | null;
  hold_until: string | null;
  sale_id: string | null;
  /** Sessions the voucher has left now; null = unlimited. */
  remaining: number | null;
  voucher_expired: boolean;
  /** What it is worth in cents, fixed when delivered; null until then and on an unlimited voucher. */
  value: number | null;
  /** How the assistant's card names it (hub#676): the package, its owner if the reader may see customers and the
   *  service. */
  label: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'service.session.get': { input: SessionRefIn; output: SessionDetailOut };
  }
}
