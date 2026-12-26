// How a party's reservation reads wherever a window names it, and what each answer to «Whose party is it?» sends.
import { FLOOR_WALK_IN } from '@erplora/ui/components';
import { defineComponent, h } from 'vue';
import { describe, expect, it } from 'vitest';

import { mountTable } from '../__tests__/mount-table';
import { reservedByTwo, tableRow } from '../__tests__/tables';
import { usePartyLines, whoseParty } from './usePartyLines';

async function lines(locale: 'en' | 'es' = 'en') {
  let found!: ReturnType<typeof usePartyLines>;
  const Probe = defineComponent({
    setup() {
      found = usePartyLines(() => 'Europe/Madrid');
      return () => h('div');
    },
  });
  await mountTable(Probe, { locale });
  return found;
}

describe('usePartyLines', () => {
  it('names each reservation of the table with its time in the business’s zone and its people', async () => {
    const { partiesAt } = await lines();
    expect(partiesAt(reservedByTwo())).toEqual([
      { id: 'r-ana', text: expect.stringMatching(/^Ana · 7:00\sPM · 2 pax$/) },
      { id: 'r-bea', text: expect.stringMatching(/^Bea · 9:00\sPM · 4 pax$/) },
    ]);
    expect(partiesAt(tableRow())).toEqual([]);
    expect(partiesAt(null)).toEqual([]);
  });

  it('says it was erased when the customer’s data is gone, and leaves out the people it does not know', async () => {
    const { partyLine } = await lines('es');
    expect(partyLine({ label: '', erased: true, held_from: '2026-10-14T17:00:00Z', party_size: 0 })).toBe('Cliente borrado · 19:00');
  });
});

describe('whoseParty', () => {
  it('sends the reservation picked, or that the party has none', () => {
    expect(whoseParty('r-ana')).toEqual({ reservation_id: 'r-ana' });
    expect(whoseParty(FLOOR_WALK_IN)).toEqual({ walk_in: true });
  });
});
