// The table of the check on the till (SALE-F19), through Tables' operations only: «Choose table» is offered while
// Tables is on and the person may see its tables and seat; the check's table is followed while they may also see
// its table checks and there is a check; a check Tables opened for the table goes on the till.
import type { SessionMe } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';
import { shallowRef } from 'vue';

import { MANAGER, mountComposable, settle } from '../../__tests__/mount-sale';
import { type TableCheck, useCheckTable } from './useCheckTable';

const TABLES_ON: SessionMe['apps'] = [{ label: 'table', state: 'on' }];
const SEE_AND_SEAT = ['table.view_table', 'table.add_session'];
const ALL_TABLES = [...SEE_AND_SEAT, 'table.view_session'];

const SEAT = { id: 's1', table_id: 't4', table_number: '4', order_id: 'o1', status: 'open' } as TableCheck;
const PARKED = { id: 's2', table_id: null, table_number: null, order_id: 'o1', status: 'parked' } as TableCheck;

function sessionWith(apps: SessionMe['apps'], permissions: string[]): SessionMe {
  return { ...MANAGER, apps, permissions: [...MANAGER.permissions, ...permissions] };
}

async function setup({ apps = TABLES_ON, permissions = ALL_TABLES, check = 'o1' as string | null } = {}) {
  const orderId = shallowRef<string | null>(check);
  const open = vi.fn<(id: string) => void>();
  let table!: ReturnType<typeof useCheckTable>;
  await mountComposable(
    () => {
      table = useCheckTable({ orderId, open });
    },
    { session: sessionWith(apps, permissions) },
  );
  return { table, orderId, open };
}

describe('useCheckTable', () => {
  it('offers «Choose table» with Tables on and the right to see its tables and to seat', async () => {
    expect((await setup({ permissions: SEE_AND_SEAT })).table.tablesOn.value).toBe(true);
  });

  it('does not offer it with Tables off or absent in the business', async () => {
    expect((await setup({ apps: [{ label: 'table', state: 'off' }] })).table.tablesOn.value).toBe(false);
    expect((await setup({ apps: [] })).table.tablesOn.value).toBe(false);
  });

  it('does not offer it without the right to see the tables or to seat', async () => {
    expect((await setup({ permissions: ['table.add_session', 'table.view_session'] })).table.tablesOn.value).toBe(false);
    expect((await setup({ permissions: ['table.view_table', 'table.view_session'] })).table.tablesOn.value).toBe(false);
  });

  it('follows the table of the check with Tables offered, the right to see its table checks and a check', async () => {
    expect((await setup()).table.followsTable.value).toBe(true);
    expect((await setup({ permissions: SEE_AND_SEAT })).table.followsTable.value).toBe(false);
    expect((await setup({ check: null })).table.followsTable.value).toBe(false);
    expect((await setup({ apps: [] })).table.followsTable.value).toBe(false);
  });

  it('the seat and the parked table check of the check are what its table follower handed up', async () => {
    const { table } = await setup();
    expect(table.choosingTable.value).toBe(false);
    expect(table.seatOfCheck.value).toBeNull();
    table.tableSeat.value = SEAT;
    table.tableParked.value = PARKED;
    expect(table.seatOfCheck.value).toBe(SEAT);
    expect(table.parkedOfCheck.value).toBe(PARKED);
  });

  it('«Choose table» is in the page from its opening until Ionic has closed it', async () => {
    const { table } = await setup();
    expect(table.tablePickerMounted.value).toBe(false);
    table.choosingTable.value = true;
    await settle();
    table.choosingTable.value = false;
    await settle();
    expect(table.tablePickerMounted.value).toBe(true);
    table.tablePickerDismissed();
    await settle();
    expect(table.tablePickerMounted.value).toBe(false);
  });

  it('without following the table, the check has no seat nor parked table check', async () => {
    const { table } = await setup({ permissions: SEE_AND_SEAT });
    table.tableSeat.value = SEAT;
    table.tableParked.value = PARKED;
    expect(table.seatOfCheck.value).toBeNull();
    expect(table.parkedOfCheck.value).toBeNull();
  });

  it('another check on the till forgets the table of the one before', async () => {
    const { table, orderId } = await setup();
    table.tableSeat.value = SEAT;
    table.tableParked.value = PARKED;
    orderId.value = 'o2';
    await settle();
    expect(table.tableSeat.value).toBeNull();
    expect(table.tableParked.value).toBeNull();
  });

  it('a check Tables opened for the table goes on the till; the check on screen, or none, stays', async () => {
    const { table, open } = await setup();
    table.onSeated({ order_id: 'o1' });
    table.onSeated({ order_id: null });
    expect(open).not.toHaveBeenCalled();
    table.onSeated({ order_id: 'o7' });
    expect(open).toHaveBeenCalledExactlyOnceWith('o7');
  });
});
