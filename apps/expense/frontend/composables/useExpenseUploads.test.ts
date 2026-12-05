import { computed, defineComponent, nextTick, ref } from 'vue';
import { describe, expect, it } from 'vitest';

import { expenseDetail, expenseRow } from '../__tests__/fixtures';
import { flush, mountExpense } from '../__tests__/mount-expense';
import type { ExpenseRow } from '../operations/expense';
import { useExpenseUploads } from './useExpenseUploads';

async function setup() {
  const source = ref<ExpenseRow[]>([]);
  const opened: string[] = [];
  const Host = defineComponent({
    setup() {
      const uploads = useExpenseUploads(source, (id) => opened.push(id));
      return { uploads, rows: computed(() => uploads.rows.value), progress: computed(() => uploads.progress.value) };
    },
    data: () => ({ files: [new File(['%PDF-1.4'], 'bill.pdf', { type: 'application/pdf' })] }),
    template: '<button data-testid="send" @click="uploads.upload(files)">Send</button><span data-testid="rows">{{ rows.map(row => row.file_name).join() }}</span><span data-testid="progress">{{ progress?.done }}/{{ progress?.total }}</span>',
  });
  const mounted = await mountExpense(Host);
  return { mounted, source, opened };
}

describe('useExpenseUploads', () => {
  it('shows a reading row immediately and follows the live result', async () => {
    const { mounted, source } = await setup();
    mounted.answer(200, { expense: expenseDetail({ status: 'reading' }), existing: false });
    await mounted.wrapper.get('[data-testid="send"]').trigger('click');
    expect(mounted.wrapper.get('[data-testid="rows"]').text()).toBe('bill.pdf');
    await flush();
    expect(mounted.sent()).toContainEqual(expect.objectContaining({ path: '/api/expense/expenses/upload', body: expect.objectContaining({ name: 'bill.pdf' }) }));
    source.value = [expenseRow({ status: 'reading' })];
    await nextTick();
    await flush();
    expect(mounted.wrapper.get('[data-testid="rows"]').text()).toBe('');
    expect(mounted.wrapper.get('[data-testid="progress"]').text()).toBe('1/1');
    source.value = [expenseRow({ status: 'to_review' })];
    await nextTick();
    await flush();
    expect(mounted.wrapper.get('[data-testid="progress"]').text()).toBe('/');
  });

  it('keeps a failed file visible as an error that can be retried', async () => {
    const { mounted } = await setup();
    mounted.answer(422, { error: { code: 'base.file_too_large', message: 'Too large' } });
    await mounted.wrapper.get('[data-testid="send"]').trigger('click');
    await flush();
    expect(mounted.wrapper.get('[data-testid="rows"]').text()).toBe('');
    expect(mounted.wrapper.vm.uploads.failures.value).toHaveLength(1);
    expect(mounted.wrapper.vm.uploads.failures.value[0].message).toContain('Too large');
  });
});
