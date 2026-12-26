// The window that asks whose party a check sits with at a table its reservations paint Reserved (TABLE-F28).
import { FloorPartyChoice } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { click, mountTable } from '../__tests__/mount-table';
import { reservedByTwo, SETTINGS } from '../__tests__/tables';
import PartyModal from './PartyModal.vue';

describe('PartyModal', () => {
  it('answers with the choice, and while its write goes the choice spins and the rest wait', async () => {
    const m = await mountTable(PartyModal, { props: { open: true, table: reservedByTwo({ number: '7' }), timeZone: SETTINGS.timezone } });
    await click(m.inDoc('table-party-r-bea'));
    expect(m.wrapper.emitted('pick')).toEqual([['r-bea']]);
    expect(m.wrapper.findComponent(FloorPartyChoice).props('pending')).toBeUndefined();
    await m.wrapper.setProps({ pending: true });
    expect(m.wrapper.findComponent(FloorPartyChoice).props('pending')).toBe('r-bea');
  });

  it('has nothing to save: the choice is the answer', async () => {
    const m = await mountTable(PartyModal, { props: { open: true, table: reservedByTwo({ number: '7' }), timeZone: SETTINGS.timezone } });
    expect(m.inDoc('table-party-submit')).toBeNull();
    expect(m.inDoc('table-party-done')).not.toBeNull();
  });
});
