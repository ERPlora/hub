import { InlineFeedback } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';
import { h } from 'vue';

import { flush, mountExpense } from '../__tests__/mount-expense';
import ExpenseBars, { type ExpenseBar } from './ExpenseBars.vue';

const ITEMS: ExpenseBar[] = [
  { key: 'supplies', label: 'Supplies', value: 100000, text: '€1,000.00', to: { path: '/expense/expenses', query: { category: 'supplies' } } },
  { key: 'rent', label: 'Rent', value: 50000, text: '€500.00', to: { path: '/expense/expenses', query: { category: 'rent' } } },
  { key: 'none', label: 'No category', value: 350, text: '€3.50' },
];

async function mount(props: Partial<InstanceType<typeof ExpenseBars>['$props']> = {}, locale: 'en' | 'es' = 'en') {
  return mountExpense({ render: () => h(ExpenseBars, { items: ITEMS, tone: 2, testid: 'expense-category', emptyLabel: 'Nothing', ...props }) }, { locale });
}

describe('ExpenseBars', () => {
  it('lists each name with its amount and a bar as long as its share of the largest, in the colour asked', async () => {
    const { wrapper } = await mount();
    const rows = wrapper.findAll('.expense-bars__row');
    expect(rows.map((row) => [row.get('.expense-bars__name').text(), row.get('.expense-bars__value').text()])).toEqual([
      ['Supplies', '€1,000.00'], ['Rent', '€500.00'], ['No category', '€3.50'],
    ]);
    expect(wrapper.findAll('.expense-bars__fill').map((fill) => fill.attributes('style'))).toEqual([
      'width: 100%;', 'width: 50%;', 'width: 0.35%;',
    ]);
    expect(wrapper.get('.expense-bars').attributes('style')).toContain('--expense-bars-tone: var(--ep-data-2)');
    expect(wrapper.get('.expense-bars__track').attributes('aria-hidden')).toBe('true');
  });

  it('opens the list filtered by a row, and a row with nowhere to go is not a link', async () => {
    const { wrapper, router } = await mount();
    expect(wrapper.get('[data-testid="expense-category-none"]').element.tagName).toBe('DIV');
    await wrapper.get('[data-testid="expense-category-rent"]').trigger('click');
    await flush();
    expect(router.currentRoute.value.fullPath).toBe('/expense/expenses?category=rent');
  });

  it('says it is loading, that there is nothing to show, or that it failed with a retry', async () => {
    expect((await mount({ loading: true })).wrapper.find('ion-skeleton-text').exists()).toBe(true);
    expect((await mount({ items: [] })).wrapper.text()).toBe('Nothing');
    const failed = await mount({ error: true }, 'es');
    expect(failed.wrapper.getComponent(InlineFeedback).text()).toContain('No se pudo cargar el balance');
    await failed.wrapper.get('[data-testid="expense-category-retry"]').trigger('click');
    expect(failed.wrapper.findComponent(ExpenseBars).emitted('retry')).toHaveLength(1);
    expect(failed.wrapper.find('.expense-bars__row').exists()).toBe(false);
  });
});
