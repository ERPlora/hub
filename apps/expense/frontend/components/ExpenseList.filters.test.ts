// The filters panel of the Expenses list (EXPENSE-F10), used as a person does: opened from its funnel, chosen in and
// applied. The panel adds its own step to the history and takes it back as it closes, so what was chosen has to
// outlive an address that does not say it yet.
import { DataTable } from '@erplora/ui/components';
import { listQueryOf, provideListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { flush, mountExpense, onListDay } from '../__tests__/mount-expense';
import ExpenseList from './ExpenseList.vue';
import ExpenseListFigures from './ExpenseListFigures.vue';

const DECEMBER = { date_from: '2026-12-01', date_to: '2026-12-31' };
const NEWEST = { sort: 'created_at', dir: 'desc' };

async function setup(path = '/expense/expenses') {
  const s = await mountExpense(ExpenseList, { path, provide: provideListTools({ exportList: async () => undefined }) });
  await s.live();
  const part = (name: string) => s.wrapper.find(`[data-testid="expense-table-${name}"]`);
  const table = () => s.wrapper.findComponent(DataTable as unknown as Component);

  async function openPanel(): Promise<void> {
    await part('filters-toggle').trigger('click');
    await flush();
    expect(s.router.currentRoute.value.query.modal).toBe('filters');
  }
  /** `picked` chosen in the panel and applied; the address and the list have settled. */
  async function apply(picked: Record<string, string>): Promise<void> {
    await openPanel();
    for (const [name, value] of Object.entries(picked)) {
      part(`filter-${name}`).element.dispatchEvent(new CustomEvent('ionChange', { detail: { value } }));
    }
    await part('filters-apply').trigger('click');
    await flush();
    await flush();
  }
  const address = () => s.router.currentRoute.value.query;
  const asked = () => s.params('expense.expense.list');
  return { ...s, part, table, openPanel, apply, address, asked };
}

describe('ExpenseList filters panel', () => {
  onListDay();

  it.each([
    [{ status: 'to_review' }, { status: 'to_review' }],
    [{ paid: 'false' }, { paid: false }],
    [{ no_data: 'true' }, { no_data: true }],
    [{ kind: 'receipt' }, { kind: 'receipt' }],
    [{ category: 'rent', kind: 'invoice' }, { category: 'rent', kind: 'invoice' }],
  ])('«Apply» of %o narrows the list and its figures, counts it on the funnel and leaves it in the address', async (picked, params) => {
    const s = await setup();
    await s.apply(picked);
    expect(s.part('filters-panel').exists()).toBe(false);
    expect(s.address()).toEqual(picked);
    expect(s.asked()).toEqual([{ ...params, ...DECEMBER, ...NEWEST, limit: 50, offset: 0 }]);
    expect(s.wrapper.getComponent(ExpenseListFigures).props('params')).toMatchObject(params);
    expect(s.part('filters-count').text()).toBe(String(Object.keys(picked).length));
  });

  it('a filter already set, by a link or by a figure, gives way to the one applied', async () => {
    const s = await setup('/expense/expenses?status=overdue&period=all');
    await s.apply({ status: 'to_review' });
    expect(s.address()).toEqual({ status: 'to_review', period: 'all' });
    expect(s.asked()).toEqual([{ status: 'to_review', ...NEWEST, limit: 50, offset: 0 }]);
  });

  it('the supplier of a link stays with the filter applied beside it', async () => {
    const s = await setup('/expense/expenses?supplier_id=s1');
    await s.apply({ kind: 'invoice' });
    expect(s.address()).toEqual({ supplier_id: 's1', kind: 'invoice' });
    expect(s.asked()).toEqual([{ supplier_id: 's1', kind: 'invoice', ...DECEMBER, ...NEWEST, limit: 50, offset: 0 }]);
  });

  it('«Download» reads the list with the filters applied', async () => {
    const s = await setup();
    await s.apply({ status: 'confirmed', category: 'goods' });
    expect(listQueryOf(s.wrapper)).toEqual({
      operation: 'expense.expense.list',
      params: { status: 'confirmed', category: 'goods', ...DECEMBER, ...NEWEST },
    });
  });

  it('the filters applied stay with another period, and the panel shows them again', async () => {
    const s = await setup();
    await s.apply({ kind: 'invoice' });
    await s.wrapper.get('[data-testid="expense-period-type"]').trigger('ionChange', { detail: { value: 'all' } });
    await flush();
    expect(s.address()).toEqual({ kind: 'invoice', period: 'all' });
    expect(s.asked()).toEqual([{ kind: 'invoice', ...NEWEST, limit: 50, offset: 0 }]);
    await s.openPanel();
    expect((s.part('filter-kind').element as HTMLElement & { value?: string }).value).toBe('invoice');
  });

  it('closed without applying, what was chosen is dropped', async () => {
    const s = await setup('/expense/expenses?kind=invoice');
    await s.openPanel();
    s.part('filter-kind').element.dispatchEvent(new CustomEvent('ionChange', { detail: { value: 'receipt' } }));
    await s.part('filters-close').trigger('click');
    await flush();
    expect(s.address()).toEqual({ kind: 'invoice' });
    expect(s.asked()).toEqual([{ kind: 'invoice', ...DECEMBER, ...NEWEST, limit: 50, offset: 0 }]);
  });

  it('«Clear» lifts every filter', async () => {
    const s = await setup('/expense/expenses?kind=invoice&status=confirmed');
    await s.openPanel();
    await s.part('filters-clear').trigger('click');
    await flush();
    await s.part('filters-close').trigger('click');
    await flush();
    await flush();
    expect(s.address()).toEqual({});
    expect(s.asked()).toEqual([{ ...DECEMBER, ...NEWEST, limit: 50, offset: 0 }]);
  });

  // The screen stays mounted under the expense opened from it, whose address says nothing of the list.
  it.each(['search=luz', 'kind=invoice&search=luz', 'kind=invoice'])('back from an expense, the list keeps %s and its address stays still', async (narrowed) => {
    const path = `/expense/expenses?${narrowed}`;
    const s = await setup(path);
    const asked = s.asked();
    await s.router.push('/expense/expenses/e1');
    await flush();
    let moves = 0;
    // Stopped after a few: an address that never settles would hang the test instead of failing it.
    s.router.beforeEach(() => ++moves < 10);
    s.router.back();
    await flush();
    await flush();
    expect(moves).toBe(1);
    expect(s.address()).toEqual(Object.fromEntries(new URLSearchParams(narrowed)));
    expect(s.asked()).toEqual(asked);
  });
});
