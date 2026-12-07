import { InlineFeedback, StatCard } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { balance, expensePage } from '../__tests__/fixtures';
import { errorFrame, flush, mountExpense, subId } from '../__tests__/mount-expense';
import ExpenseStats from './ExpenseStats.vue';

async function setup(locale: 'en' | 'es' = 'en') {
  const mounted = await mountExpense(ExpenseStats, { locale });
  await mounted.live();
  return mounted;
}

describe('ExpenseStats', () => {
  it('reads the review queue, the documents with no invoice data and this month summary once', async () => {
    const mounted = await setup();
    expect(mounted.params('expense.expense.list')).toEqual([{ status: 'to_review', limit: 1, offset: 0 }, { no_data: true, limit: 1, offset: 0 }]);
    expect(mounted.params('expense.balance.summary')).toEqual([{ period: 'this_month' }]);
    expect(mounted.wrapper.findAllComponents(StatCard).map((card) => card.props('loading'))).toEqual([true, true, true, true]);
  });

  it('is the main row of figures of its page: one row, each figure in its own colour', async () => {
    const mounted = await setup();
    const cards = mounted.wrapper.findAllComponents(StatCard);
    expect(mounted.wrapper.get('[data-testid="expense-stats"]').classes()).toContain('ep-stat-grid');
    expect(cards.map((card) => [card.props('variant'), card.props('tone')])).toEqual([['live', 1], ['live', 4], ['live', 2], ['live', 3]]);
  });

  it('says the app is not active instead of four failed figures', async () => {
    const mounted = await setup();
    mounted.net.lastStream().push(errorFrame(subId(mounted.client, 'expense.expense.list', { status: 'to_review', limit: 1, offset: 0 }), 'app_inactive'));
    await flush();
    expect(mounted.wrapper.findAllComponents(StatCard)).toHaveLength(0);
    expect(mounted.wrapper.getComponent(InlineFeedback).props('heading')).toBe('This app is not active in this business');
  });

  it('shows four figures that link to their filtered list', async () => {
    const mounted = await setup();
    await mounted.result('expense.expense.list', expensePage({ rows: [], total: 4 }), { status: 'to_review' });
    await mounted.result('expense.expense.list', expensePage({ rows: [], total: 3 }), { no_data: true });
    await mounted.result('expense.balance.summary', balance());
    const cards = mounted.wrapper.findAllComponents(StatCard);
    expect(cards.map((card) => [card.props('label'), card.props('value')])).toEqual([
      ['To review', '4'],
      ['No invoice data', '3'],
      ['Pending payment', '€242.00'],
      ['Expenses this month', '€1,000.00'],
    ]);
    expect(cards.map((card) => card.props('to'))).toEqual([
      { path: '/expense/expenses', query: { status: 'to_review', period: 'all' } },
      { path: '/expense/expenses', query: { no_data: 'true', period: 'all' } },
      { path: '/expense/expenses', query: { status: 'confirmed', paid: 'false', period: 'all' } },
      { path: '/expense/expenses', query: { status: 'confirmed', date_from: '2026-12-01', date_to: '2026-12-31' } },
    ]);
  });

  it('keeps unavailable business figures as dashes, never zeroes', async () => {
    const mounted = await setup();
    await mounted.result('expense.expense.list', expensePage({ rows: [], total: 0 }), { status: 'to_review' });
    await mounted.result('expense.expense.list', expensePage({ rows: [], total: 0 }), { no_data: true });
    await mounted.result('expense.balance.summary', balance({ expenses: null, payable: null }));
    const cards = mounted.wrapper.findAllComponents(StatCard);
    expect(cards.map((card) => card.props('value'))).toEqual(['0', '0', null, null]);
  });

  it('speaks Spanish with Spanish money formatting', async () => {
    const mounted = await setup('es');
    await mounted.result('expense.expense.list', expensePage({ rows: [], total: 2 }), { status: 'to_review' });
    await mounted.result('expense.balance.summary', balance());
    expect(mounted.wrapper.findAllComponents(StatCard).map((card) => card.props('label'))).toEqual([
      'Por revisar',
      'Sin datos de factura',
      'Pendientes de pago',
      'Gastos del mes',
    ]);
    expect(mounted.wrapper.findAllComponents(StatCard)[3].props('value')).toBe('1.000,00 €');
  });
});
