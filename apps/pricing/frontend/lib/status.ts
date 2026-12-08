// The Status column of the price lists' and the discount rules' tables. The status the screen paints is no field of
// the row: a download writes whether it is active.
import type { DataTableColumn } from '@erplora/ui/components';

import type { Status } from '../operations/fields';

type Translate = (key: string) => string;

/** The active ones until the person picks another status; the table's own blank option («All») asks for every one. */
export const DEFAULT_STATUS = 'active';
const STATUSES: readonly Status[] = ['active', 'inactive'];

export function statusColumn<T extends { is_active: boolean }>(label: string, t: Translate): DataTableColumn<T> {
  return {
    key: 'status',
    label,
    cell: 'status',
    exportKey: 'is_active',
    priority: 3,
    format: (_, row) => t(row.is_active ? 'pricing.state.active' : 'pricing.state.inactive'),
    filter: { type: 'select', options: STATUSES.map((value) => ({ value, label: t(`pricing.status.${value}`) })) },
  };
}
