// Types of apps/cash_register/schemas/counts.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { CountType, PageIn, SortDir } from './fields';
import type { SessionRefIn } from './sessions';

export interface Denominations {
  bills?: Record<string, number>;
  coins?: Record<string, number>;
}

export interface CountListIn extends PageIn {
  session_id?: string;
  session?: string;
  sort?: 'counted_at' | 'total' | 'type';
  dir?: SortDir;
}

export interface CountOut {
  id: string;
  session_id: string;
  type: CountType;
  total: number;
  denominations: Denominations;
  notes: string;
  counted_at: string;
  counted_by: string;
  /** The platform did it, not a person. */
  by_platform: boolean;
}

export interface CountAddIn extends SessionRefIn {
  type?: CountType;
  denominations?: Denominations;
  total?: number;
  notes?: string;
  /** The same on a retry, which answers with the count the first try recorded. */
  attempt_key?: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'cash_register.count.list': { input: CountListIn; output: Page<CountOut> };
    'cash_register.count.add': { input: CountAddIn; output: CountOut };
  }
}
