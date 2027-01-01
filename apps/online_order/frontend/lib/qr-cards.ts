// Which tables' QR cards the PDF carries, as the list of QR codes stands: the selected tables or, without a selection,
// those its zone filter keeps (every table, without one); only the tables with a QR have a card.
import type { DataTableFilterOption, DataTableFilters } from '@erplora/ui/components';

import type { TableCodeOut } from '../../../../frontend/generated/operation-types/online_order';

/** The filter of the Zone column: the zone's name, as the row holds it. */
export const ZONE_FILTER = 'zone_name';

export interface CardsAsListed {
  tables: TableCodeOut[];
  /** Whether the list was narrowed by a selection or a filter: the PDF then asks for these tables by id. */
  narrowed: boolean;
}

export function cardsAsListed(rows: readonly TableCodeOut[], selected: readonly string[], filters: DataTableFilters): CardsAsListed {
  const zone = filters[ZONE_FILTER];
  const picked = new Set(selected);
  const listed = picked.size ? rows.filter((row) => picked.has(row.table_id)) : rows.filter((row) => !zone || row.zone_name === zone);
  return { tables: listed.filter((row) => row.url), narrowed: picked.size > 0 || Boolean(zone) };
}

/** Each zone of the list once, by name: the options of the Zone filter. */
export function zoneOptions(rows: readonly TableCodeOut[]): DataTableFilterOption[] {
  const zones = new Set(rows.flatMap((row) => (row.zone_name ? [row.zone_name] : [])));
  return [...zones].sort((a, b) => a.localeCompare(b)).map((zone) => ({ value: zone, label: zone }));
}
