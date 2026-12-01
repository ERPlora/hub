// Types of apps/staff/schemas/accounts.py (the «Hub user» of a record) for the SDK; what they follow, in ./fields.d.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { PageIn } from './fields';

export interface AccountListIn extends PageIn {
  search?: string;
  /** Only this business user (to name the one a record hangs from). */
  user_id?: string;
}

export interface AccountOut {
  user_id: string;
  name: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'staff.account.list': { input: AccountListIn; output: Page<AccountOut> };
  }
}
