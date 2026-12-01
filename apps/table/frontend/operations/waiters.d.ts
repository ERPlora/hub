// Types of apps/table/schemas/waiters.py for the SDK; what they follow, in ./fields.d.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { PageIn } from './fields';

export interface WaiterListIn extends PageIn {
  search?: string;
}

export interface WaiterOut {
  id: string;
  name: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'table.waiter.list': { input: WaiterListIn; output: Page<WaiterOut> };
  }
}
