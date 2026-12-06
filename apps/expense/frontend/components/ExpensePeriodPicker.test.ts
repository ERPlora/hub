import { describe, expect, it } from 'vitest';

import { flush, mountExpense } from '../__tests__/mount-expense';
import type { ExpensePeriodSelection } from '../lib/expensePeriod';
import ExpensePeriodPicker from './ExpensePeriodPicker.vue';

function selected(emitted: unknown): ExpensePeriodSelection {
  const events = emitted as [ExpensePeriodSelection][];
  return events.at(-1)![0];
}

describe('ExpensePeriodPicker', () => {
  it('changes type and moves backwards and forwards with named icon buttons', async () => {
    const mounted = await mountExpense(ExpensePeriodPicker, { props: { period: '2026-12' } });
    expect(mounted.wrapper.get('[data-testid="expense-period-current"]').text()).toBe('December 2026');
    for (const direction of ['previous', 'next']) {
      const button = mounted.wrapper.get(`[data-testid="expense-period-${direction}"]`);
      expect(button.text()).toBe('');
      expect(button.attributes('aria-label')).toBe(direction === 'previous' ? 'Previous period' : 'Next period');
      expect(button.attributes('title')).toBe(button.attributes('aria-label'));
    }
    await mounted.wrapper.get('[data-testid="expense-period-previous"]').trigger('click');
    expect(selected(mounted.wrapper.emitted('update')).period).toBe('2026-11');
    await mounted.wrapper.get('[data-testid="expense-period-type"]').trigger('ionChange', { detail: { value: 'half' } });
    expect(selected(mounted.wrapper.emitted('update')).period).toBe('2026-H2');
    await mounted.wrapper.setProps({ period: '2026-H2' });
    expect(mounted.wrapper.get('[data-testid="expense-period-current"]').text()).toBe('Second half 2026');
  });

  it('speaks Spanish and puts a server period error beside the control', async () => {
    const mounted = await mountExpense(ExpensePeriodPicker, {
      locale: 'es', props: { period: '2026-H1', error: 'That period has not started yet.' },
    });
    expect(mounted.wrapper.get('[data-testid="expense-period-current"]').text()).toBe('1.er semestre 2026');
    expect(mounted.wrapper.get('[data-testid="expense-period-error"]').text()).toBe('That period has not started yet.');
    await mounted.wrapper.setProps({ period: '2026-02', error: undefined });
    await flush();
    expect(mounted.wrapper.get('[data-testid="expense-period-current"]').text()).toBe('febrero de 2026');
  });
});
