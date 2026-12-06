import { computed, defineComponent, nextTick, ref } from 'vue';
import { describe, expect, it } from 'vitest';

import { expenseDetail, expenseRow } from '../__tests__/fixtures';
import { flush, mountExpense } from '../__tests__/mount-expense';
import { useExpenseAmounts } from './useExpenseAmounts';

describe('useExpenseAmounts', () => {
  it('reads visible details and adds their bases and VAT', async () => {
    const rows = ref([expenseRow()]);
    const Host = defineComponent({
      setup() {
        const amounts = useExpenseAmounts(rows);
        return { amounts, values: computed(() => amounts.values.value) };
      },
      template: '<span data-testid="base">{{ values.e1?.base }}</span><span data-testid="vat">{{ values.e1?.vat }}</span>',
    });
    const mounted = await mountExpense(Host, { answers: { '/api/expense/expenses/detail': [200, expenseDetail()] } });
    await flush();
    expect(mounted.wrapper.get('[data-testid="base"]').text()).toBe('10000');
    expect(mounted.wrapper.get('[data-testid="vat"]').text()).toBe('2100');
  });

  it('drops amounts of rows no longer visible and reports a failed read', async () => {
    const rows = ref([expenseRow()]);
    const Host = defineComponent({
      setup: () => ({ amounts: useExpenseAmounts(rows) }),
      template: '<span data-testid="failed">{{ amounts.failed }}</span>',
    });
    const mounted = await mountExpense(Host, {
      answers: { '/api/expense/expenses/detail': [500, { error: { code: 'expense.boom', message: 'No read' } }] },
    });
    await flush();
    expect(mounted.wrapper.get('[data-testid="failed"]').text()).toBe('true');
    rows.value = [];
    await nextTick();
    await flush();
    expect(mounted.wrapper.text()).not.toContain('10000');
  });

  it('reads at most two details at once', async () => {
    const rows = ref(['e1', 'e2', 'e3', 'e4'].map((id) => expenseRow({ id })));
    const waiting: ((response: Response) => void)[] = [];
    let active = 0;
    let maximum = 0;
    const Host = defineComponent({ setup: () => ({ amounts: useExpenseAmounts(rows) }), template: '<span />' });
    await mountExpense(Host, {
      answers: {
        '/api/expense/expenses/detail': () => {
          active += 1;
          maximum = Math.max(maximum, active);
          return new Promise<Response>((resolve) => waiting.push((response) => {
            active -= 1;
            resolve(response);
          }));
        },
      },
    });
    await flush();
    expect(waiting).toHaveLength(2);
    waiting[0](Response.json(expenseDetail({ id: 'e1' })));
    await flush();
    expect(waiting).toHaveLength(3);
    for (const release of waiting.slice(1)) release(Response.json(expenseDetail()));
    await flush();
    expect(maximum).toBe(2);
  });
});
