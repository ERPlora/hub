import { computed, defineComponent, ref } from 'vue';
import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ notify: vi.fn() }));
vi.mock('@erplora/ui/shell', async (original) => ({
  ...await original<typeof import('@erplora/ui/shell')>(),
  toast: mocks.notify,
}));

import { expenseDetail, expenseRow } from '../__tests__/fixtures';
import type { ExpenseRow } from '../operations/expense';
import { flush, mountExpense } from '../__tests__/mount-expense';
import { useExpenseUploads } from './useExpenseUploads';

describe('useExpenseUploads: an existing document', () => {
  it('offers opening the expense already uploaded and adds no provisional duplicate', async () => {
    const source = ref<ExpenseRow[]>([]);
    const opened: string[] = [];
    const Host = defineComponent({
      setup() {
        const uploads = useExpenseUploads(source, (id) => opened.push(id));
        return { uploads, rows: computed(() => uploads.rows.value) };
      },
      data: () => ({ files: [new File(['%PDF-1.4'], 'same.pdf', { type: 'application/pdf' })] }),
      template: '<button data-testid="send" @click="uploads.upload(files)">Send</button><span data-testid="rows">{{ rows.length }}</span>',
    });
    const mounted = await mountExpense(Host, {
      answers: { '/api/expense/expenses/upload': [200, { expense: expenseDetail({ status: 'confirmed' }), existing: true }] },
    });
    await mounted.wrapper.get('[data-testid="send"]').trigger('click');
    await flush();
    expect(mounted.wrapper.get('[data-testid="rows"]').text()).toBe('0');
    const notice = mocks.notify.mock.calls[0][0];
    expect(notice.message).toBe('That file was already uploaded');
    notice.action.run();
    expect(opened).toEqual([expenseRow().id]);
  });
});
