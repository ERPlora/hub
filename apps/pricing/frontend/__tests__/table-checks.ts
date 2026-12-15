// What the tests of Pricing's two tables, price lists and discount rules, check alike: they open on the active rows,
// a load that fails says so with «Retry», «Activate» goes once however often it is tapped, and «Delete» waits in a
// row's «⋮». Each table's test passes its own setup.
import { DataTable } from '@erplora/ui/components';
import { toastError } from '@erplora/ui/shell';
import type { OpName } from '@erplora/ui/sdk';
import { pressRowAction, rowCells } from '@erplora/ui/testing/data-table';
import { expect, it } from 'vitest';
import type { Component } from 'vue';

import { errorFrame, flush, type mountPricing } from './mount-pricing';

/** A table of Pricing as its test sets it up: mounted, live, with its DataTable's props and its first page to show. */
export type PricingTable = Awaited<ReturnType<typeof mountPricing>> & {
  table: () => { vm: { $emit: (event: string, ...args: unknown[]) => void } };
  prop: <T = unknown>(name: string) => T;
  show: (data: unknown, rev?: number) => Promise<void>;
};

type Mounted = Awaited<ReturnType<typeof mountPricing>>;
type RowAction = { id: string; hidden?: (row: unknown) => boolean; loading?: (row: unknown) => boolean };

/** What a test reads of the mounted table `testid` of a Pricing screen: its DataTable and its props, its rows and their
 *  cells, the actions a row offers, and how it shows a page of `op` (a later `rev`: what the server lists after a change). */
export function tableOf(m: Mounted, testid: string, op: OpName) {
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const rows = () => m.wrapper.findAll(`[data-testid="${testid}-row"]`);
  /** A row's cells in the table, by its id. */
  const cells = (id: string) => rowCells(m.wrapper, id);
  const shownFor = (row: unknown) => prop<RowAction[]>('actions').filter((a) => !a.hidden?.(row)).map((a) => a.id);
  return { ...m, table, prop, rows, cells, shownFor, show: (data: unknown, rev?: number) => m.result(op, data, {}, rev) };
}

/** The table of `op`, whose blank Status option is every `noun`. */
export function itStartsOnTheActiveOnes(setup: () => Promise<PricingTable>, op: OpName, noun: string): void {
  it(`starts on the active ones, its Status filter says so, and its blank option is every ${noun}`, async () => {
    const s = await setup();
    expect(s.prop('filters')).toEqual({ status: 'active' });
    const status = s.prop<Array<{ key: string; filter?: { options?: Array<{ value: string; label: string }> } }>>('columns').find(
      (c) => c.key === 'status',
    );
    // The table's own blank option is «All»: no second «All» beside it that means something else.
    expect(status?.filter?.options).toEqual([
      { value: 'active', label: 'Active' },
      { value: 'inactive', label: 'Inactive' },
    ]);
    s.table().vm.$emit('filtersChange', { status: '' });
    await flush();
    expect(s.params(op)).toEqual([{ status: 'all', sort: 'name', dir: 'asc', limit: 50, offset: 0 }]);
    s.table().vm.$emit('filtersChange', { status: 'inactive' });
    await flush();
    expect(s.params(op)).toEqual([{ status: 'inactive', sort: 'name', dir: 'asc', limit: 50, offset: 0 }]);
  });
}

/** The table of `op`, whose failed load says `loadError`, and whose retried load answers `firstPage`. */
export function itRetriesAFailedLoad(setup: () => Promise<PricingTable>, op: OpName, loadError: string, firstPage: unknown): void {
  it('says it is loading until the first answer, and a load that fails says so with «Retry»', async () => {
    const s = await setup();
    expect(s.prop('loading')).toBe(true);
    expect(s.prop('error')).toBeUndefined();
    s.net.lastStream().push(errorFrame(s.subId(op), 'internal_error'));
    await flush();
    expect(s.prop('loading')).toBe(false);
    expect(s.prop('error')).toBe(loadError);
    expect(s.prop<{ retry: string; loadError: string }>('labels')).toMatchObject({ retry: 'Retry', loadError });
    // «Retry» asks again (the stream reopens and the server runs the query anew); its answer clears the error.
    const streams = s.net.streams.length;
    s.table().vm.$emit('retry');
    await flush();
    expect(s.net.streams.length).toBe(streams + 1);
    await s.show(firstPage);
    expect(s.prop('error')).toBeUndefined();
    expect(s.prop('loading')).toBe(false);
  });
}

type Row = { id: string; is_active: boolean };
type ListPage = { rows: Row[] };

/** A table's «Activate»: the inactive `row` of `firstPage`, posted to `path`; `errorTestid` is the notice it no longer paints. */
type Activation = { firstPage: ListPage; row: Row; path: string; errorTestid: string };

/** `page` with the row `id` as the server lists it now. */
const listedAs = (page: ListPage, id: string, isActive: boolean): ListPage => ({
  ...page,
  rows: page.rows.map((each) => (each.id === id ? { ...each, is_active: isActive } : each)),
});

/** A tablet often repeats a tap. «Activate» waits from the first tap until the live list shows the row active, also
 *  after the server answered and before that list arrives: a second tap sends nothing and leaves no error behind. A
 *  refusal undoes the wait and says why in a toast, which leaves the table where it is. */
export function itActivatesOnce(setup: () => Promise<PricingTable>, { firstPage, row, path, errorTestid }: Activation): void {
  it('«Activate» tapped again before the row shows active sends nothing more; a refusal says why', async () => {
    const s = await setup();
    await s.show(firstPage);
    const shown = () => s.prop<Row[]>('rows').find((each) => each.id === row.id)!;
    const activate = () => s.prop<RowAction[]>('actions').find((a) => a.id === 'activate')!;
    const waiting = () => activate().loading?.(shown()) === true;
    let reply: (answer: Response) => void = () => {};
    s.net.onApi(() => new Promise<Response>((resolve) => (reply = resolve)));
    await pressRowAction(s.wrapper, row.id, 'activate');
    await pressRowAction(s.wrapper, row.id, 'activate');
    await flush();
    expect([s.sent().map((call) => call.path), waiting()]).toEqual([[path], true]);

    reply(Response.json({ ...row, is_active: true }));
    await flush();
    await pressRowAction(s.wrapper, row.id, 'activate');
    await flush();
    expect([s.sent().map((call) => call.path), waiting(), shown().is_active]).toEqual([[path], true, false]);

    await s.show(listedAs(firstPage, row.id, true), 2);
    expect([waiting(), shown().is_active, activate().hidden?.(shown())]).toEqual([false, true, true]);
    expect(toastError).not.toHaveBeenCalled();

    // The refusal reaches another screen: on this one, the same activation right after it went well is the tap repeated.
    const other = await setup();
    await other.show(firstPage);
    other.answer(409, { error: { code: 'pricing.refused', message: 'Its customer group no longer exists.' } });
    await pressRowAction(other.wrapper, row.id, 'activate');
    await flush();
    expect(toastError).toHaveBeenCalledWith('Its customer group no longer exists.');
    expect(other.find(errorTestid).exists()).toBe(false);
    const refused = other.prop<RowAction[]>('actions').find((a) => a.id === 'activate')!;
    const stillInactive = other.prop<Row[]>('rows').find((each) => each.id === row.id)!;
    expect([other.sent().map((call) => call.path), refused.loading?.(stillInactive) === true]).toEqual([[path], false]);
  });
}

/** «Delete» of a table that shows `firstPage`: a delicate action, so always in the row's «⋮» and in red, with the bin. */
export function itKeepsDeleteInTheRowMenu(setup: () => Promise<PricingTable>, firstPage: unknown): void {
  it('«Delete» is a delicate action: always in the row’s «⋮», never a button of its own', async () => {
    const s = await setup();
    await s.show(firstPage);
    const actions = s.prop<Array<{ id: string; menuOnly?: boolean; color?: string; icon?: string }>>('actions');
    expect(actions.find((a) => a.id === 'delete')).toMatchObject({ menuOnly: true, color: 'danger', icon: 'trash-outline' });
  });
}
