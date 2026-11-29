// Types of apps/table/schemas/zones.py for the SDK; what they follow, in ./fields.d.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { DeletedOut, PageIn } from './fields';

export type ZoneColor = 'primary' | 'secondary' | 'tertiary' | 'success' | 'warning' | 'danger' | 'medium';

export interface ZoneRefIn {
  id?: string | null;
  zone?: string | null;
}

export interface ZoneListIn extends PageIn {
  search?: string;
  name?: string;
  color?: ZoneColor;
  is_active?: boolean;
  /** A column, `-` first for descending. */
  sort?: string;
}

export interface ZoneIn {
  name: string;
  description?: string;
  color?: ZoneColor;
  sort_order?: number | null;
}

export interface ZonePatchIn extends ZoneRefIn {
  name?: string;
  description?: string;
  color?: ZoneColor;
  sort_order?: number;
  is_active?: boolean;
}

export interface ZoneOut {
  id: string;
  name: string;
  description: string;
  color: ZoneColor;
  sort_order: number;
  is_active: boolean;
  table_count: number;
  available_count: number;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'table.zone.list': { input: ZoneListIn; output: Page<ZoneOut> };
    'table.zone.get': { input: ZoneRefIn; output: ZoneOut };
    'table.zone.create': { input: ZoneIn; output: ZoneOut };
    'table.zone.update': { input: ZonePatchIn; output: ZoneOut };
    'table.zone.delete': { input: ZoneRefIn; output: DeletedOut };
  }
}
