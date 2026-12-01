// Types of apps/table/schemas/floor_plan.py for the SDK; what they follow, in ./fields.d.ts.
import type { NoInput } from './fields';

export interface FloorStatusOut {
  usable_tables: number;
  zones: number;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'table.floor.status': { input: NoInput; output: FloorStatusOut };
  }
}
