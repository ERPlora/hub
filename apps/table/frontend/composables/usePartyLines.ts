import { FLOOR_WALK_IN, type FloorParty } from '@erplora/ui/components';

import { holdName } from '../lib/floor';
import { clock } from '../lib/format';
import type { HoldShownOut, TableOut } from '../../../../frontend/generated/operation-types/table';
import { useLocale, useT } from './useT';

/** What a write that sits a party says of whose it is. */
export type Whose = { reservation_id: string } | { walk_in: true };

export function whoseParty(choice: string): Whose {
  return choice === FLOOR_WALK_IN ? { walk_in: true } : { reservation_id: choice };
}

/** The reservations of a table as `FloorPartyChoice` lists them: «Ana · 21:00 · 2 pax». */
export function usePartyLines(timeZone: () => string) {
  const t = useT();
  const locale = useLocale();

  function partyLine(hold: Pick<HoldShownOut, 'label' | 'erased' | 'held_from' | 'party_size'>): string {
    const parts = [holdName(hold, t('table.erasedCustomer')), clock(hold.held_from, locale.value, timeZone())];
    if (hold.party_size) parts.push(t('table.pax', { count: hold.party_size }));
    return parts.filter(Boolean).join(' · ');
  }

  function partiesAt(table: TableOut | null): FloorParty[] {
    return (table?.reservations ?? []).map((row) => ({ id: row.reservation_id, text: partyLine(row) }));
  }

  return { partyLine, partiesAt };
}
