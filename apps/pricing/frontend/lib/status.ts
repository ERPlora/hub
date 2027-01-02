// The Status column of the price lists' and the discount rules' tables. The status the screen paints is no field of
// the row: a download writes whether it is active, with the screen's words for it.
import type { DataTableColumn } from '@erplora/ui/components';

import type { PriceListListIn } from '../../../../frontend/generated/operation-types/pricing';

type Translate = (key: string) => string;

/** The active ones until the person picks another status; the table's own blank option («All») asks for every one. */
export const DEFAULT_STATUS = 'active';
const STATUSES: readonly NonNullable<PriceListListIn['status']>[] = ['active', 'inactive'];

export function statusColumn<T extends { is_active: boolean }>(label: string, t: Translate): DataTableColumn<T> {
  const words = (active: boolean): string => t(active ? 'pricing.state.active' : 'pricing.state.inactive');
  return {
    key: 'status',
    label,
    cell: 'status',
    exportKey: 'is_active',
    exportOptions: [true, false].map((active) => ({ value: String(active), label: words(active) })),
    priority: 3,
    format: (_, row) => words(row.is_active),
    filter: { type: 'select', options: STATUSES.map((value) => ({ value, label: t(`pricing.status.${value}`) })) },
  };
}
