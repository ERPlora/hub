import { computed, defineComponent, nextTick, ref } from 'vue';
import { describe, expect, it } from 'vitest';

import type { Answers } from '../../../../base/frontend/__tests__/mount-in-shell';
import { expenseDetail, expenseRow } from '../__tests__/fixtures';
import { flush, mountExpense } from '../__tests__/mount-expense';
import type { ExpenseRow } from '../operations/expense';
import { useExpenseUploads } from './useExpenseUploads';

const UPLOAD = '/api/expense/expenses/upload';
const DETAIL = '/api/expense/expenses/detail';
const GONE: [number, unknown] = [404, { error: { code: 'not_found', message: 'This expense no longer exists.' } }];

async function setup(names: string[], answers: Answers) {
  const source = ref<ExpenseRow[]>([]);
  const Host = defineComponent({
    setup() {
      const uploads = useExpenseUploads(source, { open: () => undefined, review: () => undefined });
      return { uploads, rows: computed(() => uploads.rows.value), progress: computed(() => uploads.progress.value) };
    },
    data: () => ({ files: names.map((name) => new File(['%PDF-1.4'], name, { type: 'application/pdf' })) }),
    template: '<button data-testid="send" @click="uploads.upload(files)">Send</button><span data-testid="rows">{{ rows.map(row => row.file_name).join() }}</span><span data-testid="progress">{{ progress?.done }}/{{ progress?.total }}</span>',
  });
  const mounted = await mountExpense(Host, { answers });
  await mounted.wrapper.get('[data-testid="send"]').trigger('click');
  await flush();
  const text = (testid: string) => mounted.wrapper.get(`[data-testid="${testid}"]`).text();
  async function listShows(rows: ExpenseRow[]): Promise<void> {
    source.value = rows;
    await nextTick();
    await flush();
  }
  return { mounted, text, listShows };
}

describe('useExpenseUploads: an uploaded expense the list no longer shows', () => {
  it('drops the reading row and the progress of a file discarded from its review before the list saw it', async () => {
    const { mounted, text, listShows } = await setup(['bill.pdf'], {
      [UPLOAD]: [200, { expense: expenseDetail({ id: 'e9', status: 'reading' }), existing: false }],
      [DETAIL]: GONE,
    });
    expect(text('rows')).toBe('bill.pdf');
    expect(text('progress')).toBe('1/1');
    expect(mounted.sent().filter((call) => call.path === DETAIL)).toEqual([]);
    await listShows([]);
    expect(mounted.sent()).toContainEqual(expect.objectContaining({ path: DETAIL, query: { id: 'e9' } }));
    expect(text('rows')).toBe('');
    expect(text('progress')).toBe('/');
  });

  it('counts an expense of a batch discarded after the list showed it as no longer being read', async () => {
    let kept = 0;
    const { text, listShows } = await setup(['one.pdf', 'two.pdf'], {
      [UPLOAD]: async () => Response.json({ expense: expenseDetail({ id: `e${(kept += 1)}`, status: 'reading' }), existing: false }),
      [DETAIL]: GONE,
    });
    await listShows([expenseRow({ id: 'e1', status: 'reading' }), expenseRow({ id: 'e2', status: 'reading' })]);
    expect(text('progress')).toBe('1/2');
    await listShows([expenseRow({ id: 'e2', status: 'to_review' })]);
    expect(text('rows')).toBe('');
    expect(text('progress')).toBe('/');
  });

  it('drops the reading row of a file read while the list was away and that the list does not show', async () => {
    const { text, listShows } = await setup(['bill.pdf'], {
      [UPLOAD]: [200, { expense: expenseDetail({ id: 'e9', status: 'reading' }), existing: false }],
      [DETAIL]: [200, expenseDetail({ id: 'e9', status: 'to_review' })],
    });
    await listShows([]);
    expect(text('rows')).toBe('');
    expect(text('progress')).toBe('/');
  });

  it('keeps the reading row and the progress of a file the server is still reading', async () => {
    const { text, listShows } = await setup(['bill.pdf'], {
      [UPLOAD]: [200, { expense: expenseDetail({ id: 'e9', status: 'reading' }), existing: false }],
      [DETAIL]: [200, expenseDetail({ id: 'e9', status: 'reading' })],
    });
    await listShows([]);
    expect(text('rows')).toBe('bill.pdf');
    expect(text('progress')).toBe('1/1');
  });

  it('counts the next file on its own once a discarded one has left the progress', async () => {
    let kept = 0;
    const { mounted, text, listShows } = await setup(['bill.pdf'], {
      [UPLOAD]: async () => Response.json({ expense: expenseDetail({ id: `e${(kept += 1)}`, status: 'reading' }), existing: false }),
      [DETAIL]: GONE,
    });
    await listShows([]);
    expect(text('progress')).toBe('/');
    await mounted.wrapper.get('[data-testid="send"]').trigger('click');
    await flush();
    expect(text('progress')).toBe('1/1');
  });

  it('asks the server once at a time about the same file', async () => {
    let reply: (response: Response) => void = () => undefined;
    const { mounted, text, listShows } = await setup(['bill.pdf'], {
      [UPLOAD]: [200, { expense: expenseDetail({ id: 'e9', status: 'reading' }), existing: false }],
      [DETAIL]: () => new Promise<Response>((resolve) => { reply = resolve; }),
    });
    await listShows([]);
    await listShows([]);
    expect(mounted.sent().filter((call) => call.path === DETAIL)).toHaveLength(1);
    reply(Response.json(GONE[1], { status: 404 }));
    await flush();
    expect(text('rows')).toBe('');
  });
});
