// Types of apps/service/schemas/movements.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { PageIn } from './fields';

export type MovementKind =
  | 'held'
  | 'consumed'
  | 'released'
  | 'expired'
  | 'returned'
  | 'adjusted'
  | 'corrected';

export interface MovementListIn extends PageIn {
  package_id?: string;
  package?: string;
}

export interface MovementOut {
  id: string;
  kind: MovementKind;
  at: string;
  grant_id: string;
  customer_id: string;
  customer_name: string | null;
  service_id: string | null;
  service_name: string | null;
  /** Who did a session: said outside the till, or who served its sale line; null = nobody said, or an adjustment. */
  member_id: string | null;
  member_name: string | null;
  sale_id: string | null;
  appointment_id: string | null;
  /** Held for a line of a check and spent when the sale was charged; false = spent outside the till, whose actor is
   *  who spent it and whose note says why. */
  at_till: boolean;
  note: string;
  actor: string;
  /** The platform did it, not a person. */
  by_platform: boolean;
  uses_delta: number;
  days_delta: number;
  reason: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'service.movement.list': { input: MovementListIn; output: Page<MovementOut> };
    /** The name of the one record the input says by its id. */
    'service.record.get': { input: Record<string, string>; output: { name: string } };
  }
}
