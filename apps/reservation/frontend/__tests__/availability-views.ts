// What the tests of Availability's views check alike: how a test reads the view's one table, the host who only looks
// at the slots and the blocked dates, the «Add» named after what it adds, a filter without matches told from a list with
// none, and the app off here giving way to its notice.
import { DataTable, type DataTableFilters, EmptyState } from '@erplora/ui/components';
import type { OpName } from '@erplora/ui/sdk';
import { rowCells } from '@erplora/ui/testing/data-table';
import { expect, it } from 'vitest';
import type { Component } from 'vue';

import { EMPLOYEE, errorFrame, flush, type MountOptions, type mountReservation, page } from './mount-reservation';

type Mounted = Awaited<ReturnType<typeof mountReservation>>;
type ListSetup = (options?: MountOptions) => Promise<Mounted & ReturnType<typeof tableOf> & { show: () => Promise<void> }>;

/** The view's one table: its props, and the cells of its `i`-th row (`<testid>-row`). */
export function tableOf(m: Mounted, testid: string) {
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const tprop = (name: string) => (table().props() as Record<string, unknown>)[name];
  const rows = () => m.wrapper.findAll(`[data-testid="${testid}-row"]`);
  const cells = (i: number) => rowCells(m.wrapper, rows()[i].attributes('data-id')!);
  return { table, tprop, rows, cells };
}

/** What a list's filter that leaves no row says (`noMatches`), and what the list with none says (`empty`). */
interface NoMatches {
  filter: DataTableFilters;
  empty: string;
  noMatches: string;
}

/** The checks the time slots and the blocked dates share: «Add» named `add`, the host who only looks, a filter without
 *  matches, the app off. */
export function itActsLikeAnAvailabilityList(setup: ListSetup, list: { op: OpName; testid: string; add: string } & NoMatches): void {
  itNamesItsAdd(setup, list.add);
  itOnlyLooksForTheHost(setup);
  itTellsNoMatchesFromNone(setup, list.op, list);
  itGivesWayToTheAppOff(setup, list.op, list.testid);
}

function itTellsNoMatchesFromNone(setup: ListSetup, op: OpName, list: NoMatches): void {
  it('a filter that leaves no row says that none matches; the empty text is for a list with none', async () => {
    const s = await setup();
    const notice = () => s.wrapper.findComponent(EmptyState).props('heading');
    await s.result(op, page([]));
    expect(notice()).toBe(list.empty);
    s.table().vm.$emit('filtersChange', list.filter);
    await flush();
    await s.result(op, page([]));
    expect(notice()).toBe(list.noMatches);
  });
}

function itOnlyLooksForTheHost(setup: ListSetup): void {
  it('the host only looks', async () => {
    const s = await setup({ session: EMPLOYEE });
    await s.show();
    expect([s.tprop('addable'), s.tprop('actions')]).toEqual([false, []]);
  });
}

function itNamesItsAdd(setup: ListSetup, label: string): void {
  it('names its «Add» for what it adds, so a screen reader tells it apart', async () => {
    const s = await setup();
    expect((s.tprop('labels') as { add: string }).add).toBe(label);
  });
}

export function itGivesWayToTheAppOff(setup: () => Promise<Mounted>, op: OpName, testid: string): void {
  it('with the app off here, its notice takes the table’s place', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(op), 'app_inactive'));
    await flush();
    expect(s.wrapper.findComponent(DataTable as unknown as Component).exists()).toBe(false);
    expect(s.find(`${testid}-inactive`).exists()).toBe(true);
  });
}
