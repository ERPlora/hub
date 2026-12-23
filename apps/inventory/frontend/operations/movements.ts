// Types of apps/inventory/schemas/movements.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { MovementType, PageIn, Sorted } from './fields';

export interface MovementListIn extends PageIn {
  search?: string;
  movement_type?: MovementType;
  reference?: string;
  product_id?: string;
  created_from?: string;
  created_to?: string;
  sort?: Sorted<'created_at' | 'movement_type' | 'qty' | 'stock_after'>;
}

export interface MovementOut {
  id: string;
  product_id: string;
  product_name: string;
  sku: string;
  movement_type: MovementType;
  /** What the balance changed by, with its sign. */
  qty: string;
  stock_after: string;
  reason: string;
  reference: string;
  /** INVENTORY-F16: a sale's ticket, invoice or own number, a delivered order's number and its invoice's; else the reference itself. */
  reference_label: string;
  unit_cost: number | null;
  actor: string;
  created_at: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'inventory.movement.list': { input: MovementListIn; output: Page<MovementOut> };
  }
}
