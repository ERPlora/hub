// Types of apps/inventory/schemas/units.py for the SDK; what they follow, in ./fields.d.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { PageIn, UnitCode } from './fields';

export interface UnitListIn extends PageIn {
  search?: string;
}

export interface UnitOut {
  code: UnitCode;
  name: string;
  category: string;
  factor_num: number;
  factor_den: number;
  /** The step every quantity in this unit is a multiple of. */
  increment: string;
  is_reference: boolean;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'inventory.unit.list': { input: UnitListIn; output: Page<UnitOut> };
  }
}
