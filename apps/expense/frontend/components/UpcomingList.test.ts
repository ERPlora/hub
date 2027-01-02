import { StatusPill } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';
import { h } from 'vue';

import { flush, mountExpense } from '../__tests__/mount-expense';
import type { BreakdownOut } from '../../../../frontend/generated/operation-types/expense';
import UpcomingList from './UpcomingList.vue';

const ROWS: BreakdownOut['upcoming'] = [
  { id: 'e1', supplier_name: 'Iberdrola', number: 'F-1', due_date: '2026-11-28', total: 34218, overdue: true },
  { id: 'e2', supplier_name: 'Makro', number: 'M-7', due_date: '2026-12-12', total: null, overdue: false },
];

async function mount(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  const mounted = await mountExpense({ render: () => h(UpcomingList, { rows: ROWS, ...props }) }, { locale });
  await mounted.live();
  return mounted;
}

describe('UpcomingList', () => {
  it('lists each unpaid expense with its number, its due date, its amount and whether it is overdue', async () => {
    const { wrapper } = await mount({}, 'es');
    const first = wrapper.get('[data-testid="expense-due-e1"]');
    expect(first.get('h3').text()).toBe('Iberdrola');
    expect(first.get('p').text()).toContain('F-1 · 28/11/2026');
    expect(first.get('p .ep-text-whole').text()).toBe('F-1');
    expect(first.get('.expense-report-rows__amount').text()).toBe('342,18\u00a0€');
    expect(first.getComponent(StatusPill).props()).toMatchObject({ label: 'Vencido', tone: 'danger' });
    const second = wrapper.get('[data-testid="expense-due-e2"]');
    expect(second.findComponent(StatusPill).exists()).toBe(false);
    expect(second.get('.expense-report-rows__amount').text()).toBe('—');
  });

  it('opens the expense of a row', async () => {
    const { wrapper, router } = await mount();
    await wrapper.get('[data-testid="expense-due-e2"]').trigger('click');
    await flush();
    expect(router.currentRoute.value.path).toBe('/expense/expenses/e2');
  });

  it('says it is loading, that nothing falls due, or that it failed with a retry', async () => {
    expect((await mount({ rows: [], loading: true })).wrapper.find('ion-skeleton-text').exists()).toBe(true);
    expect((await mount({ rows: [] })).wrapper.text()).toBe('No upcoming due dates');
    const failed = await mount({ rows: [], error: true });
    expect(failed.wrapper.text()).toContain('The balance could not be loaded');
    await failed.wrapper.get('[data-testid="expense-due-retry"]').trigger('click');
    expect(failed.wrapper.findComponent(UpcomingList).emitted('retry')).toHaveLength(1);
  });
});
