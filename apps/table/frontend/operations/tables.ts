// Types of apps/table/schemas/tables.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { DeletedOut, PageIn, ShownTableStatus, TableShape } from './fields';
import type { TableOut, TablesOut } from './floor';

export interface TableRefIn {
  id?: string | null;
  table?: string | null;
  zone?: string | null;
}

export interface TableListIn extends PageIn {
  search?: string;
  number?: string;
  name?: string;
  zone_id?: string;
  zone?: string;
  status?: ShownTableStatus;
  shape?: TableShape;
  is_active?: boolean;
  in_service?: boolean;
  capacity_min?: number;
  capacity_max?: number;
  sort?: string;
}

export interface TableIn {
  zone_id?: string | null;
  zone?: string | null;
  number?: string | null;
  name?: string;
  capacity?: number;
  shape?: TableShape;
  position_x?: number | null;
  position_y?: number | null;
  width?: number | null;
  height?: number | null;
  attempt_key?: string;
}

export interface TableBulkIn {
  zone_id?: string | null;
  zone?: string | null;
  count: number;
  prefix?: string;
  start_number?: number;
  capacity?: number;
  shape?: TableShape;
}

export interface TablePatchIn extends TableRefIn {
  number?: string;
  name?: string;
  capacity?: number;
  shape?: TableShape;
  move_to_zone_id?: string | null;
  move_to_zone?: string | null;
  blocked?: boolean;
  is_active?: boolean;
}

export interface TableMoveIn {
  id: string;
  position_x: number;
  position_y: number;
  width?: number | null;
  height?: number | null;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'table.table.list': { input: TableListIn; output: Page<TableOut> };
    'table.table.get': { input: TableRefIn; output: TableOut };
    'table.table.create': { input: TableIn; output: TableOut };
    'table.table.bulk_create': { input: TableBulkIn; output: TablesOut };
    'table.table.update': { input: TablePatchIn; output: TableOut };
    'table.table.move': { input: TableMoveIn; output: TableOut };
    'table.table.delete': { input: TableRefIn; output: DeletedOut };
  }
}
