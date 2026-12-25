// Types of apps/customer/schemas/consent.py for the SDK; what they follow, in ./fields.ts.
import type { ConsentChannel, ConsentSource, CustomerOfIn, CustomerPageOf, PageIn } from './fields';

export interface ConsentStateRow {
  purpose: string;
  channel: ConsentChannel | '';
  state: 'granted' | 'withdrawn';
  contact_point: string | null;
  source: ConsentSource;
  notice_version: string;
  occurred_at: string;
  recorded_by: string;
  /** The platform did it, not a person. */
  by_platform: boolean;
  evidence: string;
}

export interface ConsentRow {
  id: string;
  customer_id: string;
  purpose: string;
  /** Empty for a permission that is not about reaching the person (health data, CUSTOMER-F32). */
  channel: ConsentChannel | '';
  state: 'granted' | 'withdrawn';
  contact_point: string | null;
  source: ConsentSource;
  notice_text: string;
  notice_version: string;
  evidence: string;
  reason: string;
  recorded_by: string;
  /** The platform did it, not a person. */
  by_platform: boolean;
  occurred_at: string;
  created_at: string;
}

export interface ConsentGrantIn extends CustomerOfIn {
  channel: ConsentChannel;
  purpose?: string;
  source?: ConsentSource;
  evidence?: string;
  occurred_at?: string | null;
}

export interface ConsentWithdrawIn extends CustomerOfIn {
  channel: ConsentChannel;
  purpose?: string;
  source?: ConsentSource;
  reason?: string;
  evidence?: string;
  occurred_at?: string | null;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'customer.consent.history': {
      input: CustomerOfIn & PageIn & { search?: string };
      output: CustomerPageOf<ConsentRow>;
    };
    'customer.consent.state': { input: CustomerOfIn; output: { customer_id: string; rows: ConsentStateRow[] } };
    'customer.consent.grant': { input: ConsentGrantIn; output: ConsentRow };
    'customer.consent.withdraw': { input: ConsentWithdrawIn; output: ConsentRow };
  }
}
