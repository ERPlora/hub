import { computed, defineComponent, ref } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ notify: vi.fn() }));
vi.mock('@erplora/ui/shell', async (original) => ({
  ...await original<typeof import('@erplora/ui/shell')>(),
  toast: mocks.notify,
}));

import { expenseDetail, expenseRow } from '../__tests__/fixtures';
import type { ExpenseRowOut } from '../../../../frontend/generated/operation-types/expense';
import { flush, mountExpense } from '../__tests__/mount-expense';
import { useExpenseUploads } from './useExpenseUploads';

async function setup(names: string[]) {
  const source = ref<ExpenseRowOut[]>([]);
  const opened: string[] = [];
  const reviewed: string[] = [];
  const Host = defineComponent({
    setup() {
      const uploads = useExpenseUploads(source, { open: (id) => opened.push(id), review: (id) => reviewed.push(id) });
      return { uploads, rows: computed(() => uploads.rows.value) };
    },
    data: () => ({ files: names.map((name) => new File(['%PDF-1.4'], name, { type: 'application/pdf' })) }),
    template: '<button data-testid="send" @click="uploads.upload(files)">Send</button><span data-testid="rows">{{ rows.length }}</span>',
  });
  const mounted = await mountExpense(Host, {
    answers: { '/api/expense/expenses/upload': [200, { expense: expenseDetail({ status: 'confirmed' }), existing: true }] },
  });
  await mounted.wrapper.get('[data-testid="send"]').trigger('click');
  await flush();
  return { mounted, opened, reviewed };
}

describe('useExpenseUploads: an existing document', () => {
  beforeEach(() => mocks.notify.mockClear());

  it('opens the expense already uploaded when it was the only file, and adds no provisional duplicate', async () => {
    const { mounted, opened, reviewed } = await setup(['same.pdf']);
    expect(mounted.wrapper.get('[data-testid="rows"]').text()).toBe('0');
    expect(reviewed).toEqual([expenseRow().id]);
    expect(opened).toEqual([]);
    const notice = mocks.notify.mock.calls[0][0];
    expect(notice.message).toBe('That file was already uploaded');
    expect(notice.action).toBeUndefined();
  });

  it('offers opening the expense already uploaded within a batch, without leaving the list', async () => {
    const { mounted, opened, reviewed } = await setup(['same.pdf', 'again.pdf']);
    expect(mounted.wrapper.get('[data-testid="rows"]').text()).toBe('0');
    expect(reviewed).toEqual([]);
    const notice = mocks.notify.mock.calls[0][0];
    expect(notice.message).toBe('That file was already uploaded');
    notice.action.run();
    expect(opened).toEqual([expenseRow().id]);
  });
});
