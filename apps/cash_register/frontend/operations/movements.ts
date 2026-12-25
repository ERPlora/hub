// Types of apps/cash_register/schemas/movements.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { ManualType, MethodType, MovementType, PageIn, SortDir } from './fields';
import type { SessionRefIn } from './sessions';

export interface MovementListIn extends PageIn {
  session_id?: string;
  session?: string;
  unassigned?: boolean;
  search?: string;
  type?: MovementType;
  method_type?: MethodType;
  amount_min?: number;
  amount_max?: number;
  sort?: 'created_at' | 'amount' | 'type' | 'method_type';
  dir?: SortDir;
}

export interface MovementRow {
  key: string;
  session_id: string | null;
  type: MovementType;
  amount: number;
  signed_amount: number;
  method_type: MethodType;
  method_name: string;
  description: string;
  sale_id: string | null;
  sale_number: string;
  /** TICKET-2026-000001, FACT-2026-000001; empty while the sale has no document. */
  document_number: string;
  document_type: string;
  gift_total: number | null;
  created_at: string;
  created_by: string;
  /** The platform did it, not a person. */
  by_platform: boolean;
}

export interface MovementAddIn extends SessionRefIn {
  type: ManualType;
  amount: number;
  method_type?: MethodType;
  description?: string;
  /** The same on a retry, which answers with the movement the first try recorded. */
  attempt_key?: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'cash_register.movement.list': { input: MovementListIn; output: Page<MovementRow> };
    'cash_register.movement.add': { input: MovementAddIn; output: MovementRow };
  }
}
