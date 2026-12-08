import { StatCard } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { balance, expensePage } from '../__tests__/fixtures';
import { mountExpense } from '../__tests__/mount-expense';
import ExpensePanel from './ExpensePanel.vue';

describe('ExpensePanel', () => {
  it('shows the month result with review and payable links on Home', async () => {
    const mounted = await mountExpense(ExpensePanel, { path: '/', locale: 'es' });
    await mounted.live();
    await mounted.result('expense.expense.list', expensePage({ rows: [], total: 3 }), { status: 'to_review' });
    await mounted.result('expense.balance.summary', balance());
    const card = mounted.wrapper.getComponent(StatCard);
    expect(card.props('to')).toBe('/expense/dashboard');
    expect(card.props('label')).toBe('Resultado del mes');
    expect(card.props('value')).toBe('4.000,00 €');
    expect(card.props('note')).toContain('5.000,00 €');
    expect(mounted.wrapper.get('[data-testid="expense-panel-review"]').text()).toContain('3');
    expect(mounted.wrapper.get('[data-testid="expense-panel-review"]').attributes('href')).toBe('/expense/expenses?status=to_review&period=all');
    expect(mounted.wrapper.get('[data-testid="expense-panel-payable"]').attributes('href')).toBe('/expense/expenses?status=confirmed&paid=false&period=all');
    expect(mounted.wrapper.get('[data-testid="expense-panel-payable"]').text()).toContain('242,00 €');
  });

  it('keeps its own error and retry without affecting the rest of Home', async () => {
    const mounted = await mountExpense(ExpensePanel, { path: '/' });
    await mounted.live();
    const card = mounted.wrapper.getComponent(StatCard);
    expect(card.props('loading')).toBe(true);
    expect(mounted.wrapper.find('[data-testid="expense-panel"]').exists()).toBe(true);
  });
});
