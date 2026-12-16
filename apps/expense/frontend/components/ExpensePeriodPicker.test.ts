import { DateField } from '@erplora/ui/components';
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
    expect(mounted.wrapper.get('[data-testid="expense-period-current"]').text()).toBe('Second half of 2026');
  });

  it('speaks Spanish and puts a server period error beside the control', async () => {
    const mounted = await mountExpense(ExpensePeriodPicker, {
      locale: 'es', props: { period: '2026-H1', error: 'That period has not started yet.' },
    });
    expect(mounted.wrapper.get('[data-testid="expense-period-current"]').text()).toBe('1.er semestre de 2026');
    expect(mounted.wrapper.get('[data-testid="expense-period-error"]').text()).toBe('That period has not started yet.');
    await mounted.wrapper.setProps({ period: '2026-02', error: undefined });
    await flush();
    expect(mounted.wrapper.get('[data-testid="expense-period-current"]').text()).toBe('febrero de 2026');
  });

  it.each([
    ['2026-Q1', '1.er trimestre de 2026'],
    ['2026-Q2', '2.º trimestre de 2026'],
    ['2026-Q3', '3.er trimestre de 2026'],
    ['2026-Q4', '4.º trimestre de 2026'],
    ['2026-H2', '2.º semestre de 2026'],
    ['2025', '2025'],
  ])('names %s in Spanish as «%s»', async (period, label) => {
    const mounted = await mountExpense(ExpensePeriodPicker, { locale: 'es', props: { period } });
    expect(mounted.wrapper.get('[data-testid="expense-period-current"]').text()).toBe(label);
  });

  it('offers every date only where it is allowed and hides the arrows while it is chosen', async () => {
    const mounted = await mountExpense(ExpensePeriodPicker, { props: { period: '2026-12' } });
    expect(mounted.wrapper.findAll('ion-select-option').map((option) => (option.element as HTMLElement & { value?: string }).value)).toEqual(['month', 'quarter', 'half', 'year', 'range']);
    await mounted.wrapper.setProps({ allowAll: true, period: 'all' });
    expect(mounted.wrapper.findAll('ion-select-option').map((option) => option.text())).toEqual(['Month', 'Quarter', 'Half-year', 'Year', 'Dates', 'All dates']);
    expect((mounted.wrapper.get('[data-testid="expense-period-type"]').element as HTMLElement & { value?: string }).value).toBe('all');
    expect(mounted.wrapper.find('[data-testid="expense-period-current"]').exists()).toBe(false);
    expect(mounted.wrapper.find('[data-testid="expense-period-previous"]').exists()).toBe(false);
    await mounted.wrapper.get('[data-testid="expense-period-type"]').trigger('ionChange', { detail: { value: 'quarter' } });
    expect(selected(mounted.wrapper.emitted('update')).kind).toBe('quarter');
    await mounted.wrapper.get('[data-testid="expense-period-type"]').trigger('ionChange', { detail: { value: 'all' } });
    expect((mounted.wrapper.emitted('update') as unknown[][]).at(-1)).toEqual([null]);
  });

  it('chooses dates: a start and an end take the place of the arrows, each one bounded by the other', async () => {
    const mounted = await mountExpense(ExpensePeriodPicker, { props: { period: '2026-Q3' } });
    await mounted.wrapper.get('[data-testid="expense-period-type"]').trigger('ionChange', { detail: { value: 'range' } });
    expect(selected(mounted.wrapper.emitted('update')).period).toBe('2026-07-01/2026-09-30');
    await mounted.wrapper.setProps({ period: '2026-07-01/2026-09-30' });
    expect((mounted.wrapper.get('[data-testid="expense-period-type"]').element as HTMLElement & { value?: string }).value).toBe('range');
    for (const gone of ['previous', 'current', 'next']) expect(mounted.wrapper.find(`[data-testid="expense-period-${gone}"]`).exists()).toBe(false);
    const [start, end] = mounted.wrapper.findAllComponents(DateField);
    expect([start.props('label'), start.props('modelValue'), start.props('max'), start.props('required')]).toEqual(['Start date', '2026-07-01', '2026-09-30', true]);
    expect([end.props('label'), end.props('modelValue'), end.props('min'), end.props('required')]).toEqual(['End date', '2026-09-30', '2026-07-01', true]);
    start.vm.$emit('update:modelValue', '2026-07-15');
    expect(selected(mounted.wrapper.emitted('update')).period).toBe('2026-07-15/2026-09-30');
    end.vm.$emit('update:modelValue', '2026-12-31');
    expect(selected(mounted.wrapper.emitted('update')).period).toBe('2026-07-01/2026-12-31');
    await mounted.wrapper.get('[data-testid="expense-period-type"]').trigger('ionChange', { detail: { value: 'month' } });
    expect(selected(mounted.wrapper.emitted('update')).period).toBe('2026-07');
  });

  it('names the dates and their ends in Spanish', async () => {
    const mounted = await mountExpense(ExpensePeriodPicker, { locale: 'es', props: { period: '2025-07-01/2026-06-30' } });
    expect(mounted.wrapper.findAll('ion-select-option').map((option) => option.text())).toContain('Fechas');
    expect(mounted.wrapper.findAllComponents(DateField).map((field) => field.props('label'))).toEqual(['Fecha de inicio', 'Fecha de fin']);
  });
});
