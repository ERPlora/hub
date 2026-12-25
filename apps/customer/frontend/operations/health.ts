// Types of apps/customer/schemas/health.py for the SDK; what they follow, in ./fields.ts.
import type { ConsentSource, CustomerOfIn } from './fields';

/** Health data of a card (CUSTOMER-F32): its own block, only with the person's explicit permission. */
export type HealthTestResult = '' | 'negative' | 'positive';

export interface HealthOut {
  customer_id: string;
  consent: 'none' | 'granted' | 'withdrawn';
  consent_at: string | null;
  consent_by: string;
  /** The platform did it, not a person. */
  consent_by_platform: boolean;
  notice_text: string;
  allergies: string;
  /** `YYYY-MM-DD`. */
  sensitivity_test_on: string | null;
  sensitivity_test_result: HealthTestResult;
  updated_at: string | null;
  updated_by: string;
}

export interface HealthGrantIn extends CustomerOfIn {
  notice_text: string;
  notice_version?: string;
  source?: ConsentSource;
  evidence?: string;
  occurred_at?: string | null;
}

export interface HealthWithdrawIn extends CustomerOfIn {
  source?: ConsentSource;
  reason?: string;
}

export interface HealthIn extends CustomerOfIn {
  allergies?: string;
  sensitivity_test_on?: string | null;
  sensitivity_test_result?: HealthTestResult;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'customer.health.detail': { input: CustomerOfIn; output: HealthOut };
    'customer.health.grant': { input: HealthGrantIn; output: HealthOut };
    'customer.health.withdraw': { input: HealthWithdrawIn; output: HealthOut };
    'customer.health.update': { input: HealthIn; output: HealthOut };
  }
}
