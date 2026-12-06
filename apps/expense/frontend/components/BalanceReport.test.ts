import { InlineFeedback, StatCard } from '@erplora/ui/components';
import { describe, expect, it, vi } from 'vitest';

import { balance } from '../__tests__/fixtures';
import { errorFrame, flush, mountExpense, subId } from '../__tests__/mount-expense';
import BalanceReport from './BalanceReport.vue';

const BREAKDOWN = {
  period: 'this_month', date_from: '2026-12-01', date_to: '2026-12-31',
  categories: [{ category: 'supplies', amount: 100000, count: 2 }],
  upcoming: [{ id: 'e1', supplier_name: 'Iberdrola', number: 'F-1', due_date: '2026-12-20', total: 12100, overdue: true }],
};

async function setup(locale: 'en' | 'es' = 'en') {
  const mounted = await mountExpense(BalanceReport, { locale, path: '/expense?tab=balance' });
  await mounted.live();
  return mounted;
}

async function show(mounted: Awaited<ReturnType<typeof setup>>, data = balance()) {
  await mounted.result('expense.balance.summary', data);
  await mounted.result('expense.balance.breakdown', BREAKDOWN);
}

describe('BalanceReport', () => {
  it('reads both live balance queries and moves their shared selected period', async () => {
    const s = await setup();
    expect(s.params('expense.balance.summary')).toEqual([{ period: '2026-12' }]);
    expect(s.params('expense.balance.breakdown')).toEqual([{ period: '2026-12' }]);
    expect(s.wrapper.find('ion-segment').exists()).toBe(false);
    expect(s.wrapper.get('[data-testid="expense-period-current"]').text()).toBe('December 2026');
    await s.wrapper.get('[data-testid="expense-period-previous"]').trigger('click');
    await flush();
    expect(s.params('expense.balance.summary')).toContainEqual({ period: '2026-11' });
    expect(s.params('expense.balance.breakdown')).toContainEqual({ period: '2026-11' });
    await s.wrapper.get('[data-testid="expense-period-type"]').trigger('ionChange', { detail: { value: 'year' } });
    await flush();
    expect(s.params('expense.balance.summary')).toContainEqual({ period: '2026' });
    expect(s.params('expense.balance.breakdown')).toContainEqual({ period: '2026' });
  });

  it('shows income, expenses, result, both VAT figures, VAT due and payable', async () => {
    const s = await setup();
    await show(s);
    const cards = s.wrapper.findAllComponents(StatCard);
    expect(cards.map((card) => [card.props('label'), card.props('value')])).toEqual([
      ['Income', '€5,000.00'], ['Expenses', '€1,000.00'], ['Result', '€4,000.00'],
      ['Output VAT', '€1,050.00'], ['Input VAT', '€210.00'], ['VAT to pay', '€840.00'], ['Pending payment', '€242.00'],
    ]);
    expect(cards[2].props('trend')).toMatchObject({ direction: 'up', label: 'Positive result' });
  });

  it('shows VAT to offset in positive, never a negative VAT to pay', async () => {
    const s = await setup();
    await show(s, balance({ vat_due: 0, vat_to_offset: 25000 }));
    const vat = s.wrapper.findAllComponents(StatCard).find((card) => card.props('testid') === 'expense-balance-vat');
    expect(vat?.props('label')).toBe('VAT to offset');
    expect(vat?.props('value')).toBe('€250.00');
  });

  it('shows the no-permission state instead of zeroes when figures are null', async () => {
    const s = await setup();
    await show(s, balance({ income: null, expenses: null, result: null, vat_output: null, vat_input: null, vat_due: null, vat_to_offset: null, payable: null }));
    expect(s.wrapper.getComponent(InlineFeedback).props('heading')).toBe('You do not have permission to see business figures');
    expect(s.wrapper.findAllComponents(StatCard)).toHaveLength(0);
  });

  it('filters expenses by category and opens a due expense', async () => {
    const s = await setup();
    await show(s);
    await s.wrapper.get('[data-testid="expense-category-supplies"]').trigger('click');
    await flush();
    expect(s.router.currentRoute.value.query).toEqual({
      category: 'supplies', period: '2026-12', date_from: '2026-12-01', date_to: '2026-12-31',
    });
    await s.wrapper.get('[data-testid="expense-due-e1"]').trigger('click');
    await flush();
    expect(s.router.currentRoute.value.path).toBe('/expense/expenses/e1');
    expect(s.wrapper.getComponent({ name: 'StatusPill' }).props('label')).toBe('Overdue');
  });

  it('shows a failed summary with its reason and retries', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(subId(s.client, 'expense.balance.summary'), 'expense.boom'));
    await flush();
    expect(s.wrapper.text()).toContain('The balance could not be loaded');
    const reconnect = vi.spyOn(s.client.stream, 'reconnect');
    await s.wrapper.get('[data-testid="expense-balance-retry"]').trigger('click');
    expect(reconnect).toHaveBeenCalledOnce();
  });

  it('speaks Spanish', async () => {
    const s = await setup('es');
    await show(s, balance({ vat_due: 0, vat_to_offset: 1000 }));
    expect(s.wrapper.text()).toContain('IVA a compensar');
    expect(s.wrapper.text()).toContain('Suministros');
    expect(s.wrapper.text()).toContain('Próximos vencimientos');
  });
});
