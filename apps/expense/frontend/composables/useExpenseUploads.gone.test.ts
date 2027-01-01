import { RELEASE_GRACE_MS } from '@erplora/ui/sdk';
import { computed, defineComponent, nextTick, ref } from 'vue';
import { describe, expect, it } from 'vitest';

import type { Answers } from '../../../../base/frontend/__tests__/mount-in-shell';
import { expenseDetail, expenseRow } from '../__tests__/fixtures';
import { flush, mountExpense } from '../__tests__/mount-expense';
import type { ExpenseOut, ExpenseRowOut } from '../../../../frontend/generated/operation-types/expense';
import { useExpenseUploads } from './useExpenseUploads';

const UPLOAD = '/api/expense/expenses/upload';
const STATUSES = 'expense.expense.statuses';

/** Each upload kept by the server as the next expense, e1, e2…, still being read. */
function keptInTurn(): Answers {
  let kept = 0;
  return { [UPLOAD]: async () => Response.json({ expense: expenseDetail({ id: `e${(kept += 1)}`, status: 'reading' }), existing: false }) };
}

async function setup(names: string[], answers: Answers = keptInTurn()) {
  const source = ref<ExpenseRowOut[]>([]);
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
  // The stream opens with the first live query: the one that follows the batch.
  if (mounted.client.stream.subscriptions(STATUSES).length) await mounted.live();
  const text = (testid: string) => mounted.wrapper.get(`[data-testid="${testid}"]`).text();
  /** The ids each live query of the list follows, once the one a finished batch leaves has been let go. */
  async function following(): Promise<string[][]> {
    await mounted.clock.advance(RELEASE_GRACE_MS);
    return mounted.client.stream.subscriptions(STATUSES).map((sub) => (sub.params as { ids: string[] }).ids);
  }
  /** What the server says now of the expenses the list follows. */
  async function serverSays(statuses: Record<string, ExpenseOut['status'] | null>): Promise<void> {
    await mounted.result(STATUSES, { rows: Object.entries(statuses).map(([id, status]) => ({ id, status })) });
    await mounted.reopen();
  }
  async function listShows(rows: ExpenseRowOut[]): Promise<void> {
    source.value = rows;
    await nextTick();
    await flush();
  }
  return { mounted, text, following, serverSays, listShows };
}

describe('useExpenseUploads: what the list follows of the files it uploads', () => {
  it('follows the files of a batch with one live query and drops a file discarded from its review', async () => {
    const { text, following, serverSays } = await setup(['bill.pdf']);
    expect(await following()).toEqual([['e1']]);
    expect(text('rows')).toBe('bill.pdf');
    expect(text('progress')).toBe('1/1');
    await serverSays({ e1: null });
    expect(text('rows')).toBe('');
    expect(text('progress')).toBe('/');
    expect(await following()).toEqual([]);
  });

  it('ends the progress of a batch read with dates outside the period the list shows', async () => {
    const { text, following, serverSays, listShows } = await setup(['one.pdf', 'two.pdf']);
    expect(await following()).toEqual([['e1', 'e2']]);
    await listShows([]);
    expect(text('progress')).toBe('1/2');
    await serverSays({ e1: 'to_review', e2: 'to_review' });
    expect(text('rows')).toBe('');
    expect(text('progress')).toBe('/');
  });

  it('asks nothing expense by expense, with one live query at a time, while a batch of five is read', async () => {
    const { mounted, text, following, serverSays, listShows } = await setup(['1.pdf', '2.pdf', '3.pdf', '4.pdf', '5.pdf']);
    const ids = ['e1', 'e2', 'e3', 'e4', 'e5'];
    const opened = new Set(mounted.client.stream.subscriptions(STATUSES).map((sub) => sub.id));
    for (let read = 1; read <= ids.length; read += 1) {
      await serverSays(Object.fromEntries(ids.map((id, index) => [id, index < read ? 'to_review' : 'reading'])));
      await listShows(ids.slice(0, read).map((id) => expenseRow({ id, status: 'to_review' })));
      expect((await following()).length).toBeLessThanOrEqual(1);
      for (const sub of mounted.client.stream.subscriptions(STATUSES)) opened.add(sub.id);
    }
    expect(text('progress')).toBe('/');
    expect(await following()).toEqual([]);
    expect(mounted.sent().filter((call) => call.path.startsWith('/api/expense/expenses/') && call.path !== UPLOAD)).toEqual([]);
    expect(opened.size).toBeLessThanOrEqual(ids.length);
  });

  it('keeps the reading row and the progress of a file the server is still reading', async () => {
    const { text, following, serverSays, listShows } = await setup(['bill.pdf']);
    await serverSays({ e1: 'reading' });
    await listShows([]);
    expect(text('rows')).toBe('bill.pdf');
    expect(text('progress')).toBe('1/1');
    expect(await following()).toEqual([['e1']]);
  });

  it('takes out only the files the server names', async () => {
    const { text, serverSays } = await setup(['one.pdf', 'two.pdf']);
    await serverSays({ e1: 'to_review' });
    expect(text('rows')).toBe('two.pdf');
    expect(text('progress')).toBe('2/2');
  });

  it('follows the files past the first hundred as the first ones end', async () => {
    const names = Array.from({ length: 101 }, (_, index) => `${index + 1}.pdf`);
    const { text, following, serverSays } = await setup(names);
    const first = names.slice(0, 100).map((_, index) => `e${index + 1}`);
    expect(await following()).toEqual([first]);
    await serverSays(Object.fromEntries(first.map((id) => [id, 'to_review'])));
    expect(await following()).toEqual([['e101']]);
    expect(text('progress')).toBe('101/101');
    await serverSays({ e101: null });
    expect(text('progress')).toBe('/');
  });

  it('lets its live query go when the list closes', async () => {
    const { mounted, following } = await setup(['bill.pdf']);
    mounted.wrapper.unmount();
    expect(await following()).toEqual([]);
  });

  it('counts the next file on its own once a discarded one has left the progress', async () => {
    const { mounted, text, following, serverSays } = await setup(['bill.pdf']);
    await serverSays({ e1: null });
    await mounted.wrapper.get('[data-testid="send"]').trigger('click');
    await flush();
    await mounted.reopen();
    expect(text('progress')).toBe('1/1');
    expect(await following()).toEqual([['e2']]);
  });
});
