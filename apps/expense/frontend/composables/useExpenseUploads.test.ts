import { computed, defineComponent, nextTick, ref } from 'vue';
import { describe, expect, it } from 'vitest';

import { expenseDetail, expenseRow, fileOfSize } from '../__tests__/fixtures';
import { flush, mountExpense } from '../__tests__/mount-expense';
import type { ExpenseRowOut } from '../../../../frontend/generated/operation-types/expense';
import { type UploadFailure, useExpenseUploads } from './useExpenseUploads';

async function setup() {
  const source = ref<ExpenseRowOut[]>([]);
  const opened: string[] = [];
  const reviewed: string[] = [];
  const Host = defineComponent({
    setup() {
      const uploads = useExpenseUploads(source, { open: (id) => opened.push(id), review: (id) => reviewed.push(id) });
      return { uploads, rows: computed(() => uploads.rows.value), progress: computed(() => uploads.progress.value) };
    },
    data: () => ({ files: [new File(['%PDF-1.4'], 'bill.pdf', { type: 'application/pdf' })] }),
    template: '<button data-testid="send" @click="uploads.upload(files)">Send</button><span data-testid="rows">{{ rows.map(row => row.file_name).join() }}</span><span data-testid="progress">{{ progress?.done }}/{{ progress?.total }}</span>',
  });
  const mounted = await mountExpense(Host);
  return { mounted, source, opened, reviewed };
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

  it('refuses a file over 25 MB without sending it, and the others of its batch go up', async () => {
    const { mounted } = await setup();
    mounted.answer(200, { expense: expenseDetail({ status: 'reading' }), existing: false });
    await mounted.wrapper.vm.uploads.upload([fileOfSize('heavy.pdf', 26 * 1024 * 1024), new File(['%PDF-1.4'], 'bill.pdf')]);
    await flush();
    expect(mounted.sent().map((call) => (call.body as { name: string }).name)).toEqual(['bill.pdf']);
    expect(mounted.wrapper.vm.uploads.failures.value.map((failure: UploadFailure) => [failure.file.name, failure.message])).toEqual([
      ['heavy.pdf', 'That file weighs more than 25 MB'],
    ]);
  });

  it('removes the failure after its retry is accepted', async () => {
    const { mounted } = await setup();
    mounted.answer(429, { error: { code: 'base.rate_limited', message: 'Too many requests' } });
    await mounted.wrapper.get('[data-testid="send"]').trigger('click');
    await flush();
    const failure = mounted.wrapper.vm.uploads.failures.value[0];
    mounted.answer(200, { expense: expenseDetail({ status: 'reading' }), existing: false });
    await mounted.wrapper.vm.uploads.retry(failure);
    await flush();
    expect(mounted.wrapper.vm.uploads.failures.value).toEqual([]);
  });

  it('uploads four files one at a time and in their chosen order', async () => {
    const { mounted } = await setup();
    const waiting: { name: string; resolve: (response: Response) => void }[] = [];
    mounted.net.onApi(({ init }) => {
      const body = JSON.parse(String(init.body)) as { name: string };
      return new Promise<Response>((resolve) => waiting.push({ name: body.name, resolve }));
    });
    const files = ['one.pdf', 'two.pdf', 'three.pdf', 'four.pdf'].map((name) => new File(['%PDF-1.4'], name));
    const sending = mounted.wrapper.vm.uploads.upload(files);
    await flush();
    expect(waiting.map(({ name }) => name)).toEqual(['one.pdf']);
    for (let index = 0; index < files.length; index += 1) {
      waiting[index].resolve(Response.json({ expense: expenseDetail({ id: `e${index + 1}`, status: 'reading' }), existing: false }));
      await flush();
      expect(waiting.map(({ name }) => name)).toEqual(files.slice(0, index + 2).map((file) => file.name));
    }
    await sending;
  });

  it('keeps a second drop waiting until the first one has been sent', async () => {
    const { mounted } = await setup();
    const waiting: { name: string; resolve: (response: Response) => void }[] = [];
    mounted.net.onApi(({ init }) => {
      const body = JSON.parse(String(init.body)) as { name: string };
      return new Promise<Response>((resolve) => waiting.push({ name: body.name, resolve }));
    });
    const first = mounted.wrapper.vm.uploads.upload([new File(['%PDF-1.4'], 'first.pdf')]);
    const second = mounted.wrapper.vm.uploads.upload([new File(['%PDF-1.4'], 'second.pdf')]);
    await flush();
    expect(waiting.map(({ name }) => name)).toEqual(['first.pdf']);
    waiting[0].resolve(Response.json({ expense: expenseDetail({ id: 'e1', status: 'reading' }), existing: false }));
    await flush();
    expect(waiting.map(({ name }) => name)).toEqual(['first.pdf', 'second.pdf']);
    waiting[1].resolve(Response.json({ expense: expenseDetail({ id: 'e2', status: 'reading' }), existing: false }));
    await Promise.all([first, second]);
  });

  it('opens the review of a single file as soon as the server has kept it', async () => {
    const { mounted, opened, reviewed } = await setup();
    mounted.answer(200, { expense: expenseDetail({ id: 'e9', status: 'reading' }), existing: false });
    await mounted.wrapper.get('[data-testid="send"]').trigger('click');
    await flush();
    expect(reviewed).toEqual(['e9']);
    expect(opened).toEqual([]);
  });

  it('leaves several files uploaded together in the list, each one to be reviewed from it', async () => {
    const { mounted, reviewed } = await setup();
    mounted.answer(200, { expense: expenseDetail({ status: 'reading' }), existing: false });
    await mounted.wrapper.vm.uploads.upload([new File(['%PDF-1.4'], 'one.pdf'), new File(['%PDF-2.0'], 'two.pdf')]);
    await flush();
    expect(mounted.sent().filter((call) => call.path === '/api/expense/expenses/upload')).toHaveLength(2);
    expect(reviewed).toEqual([]);
  });

  it('opens no review when the single file could not be uploaded', async () => {
    const { mounted, reviewed } = await setup();
    mounted.answer(422, { error: { code: 'base.file_too_large', message: 'Too large' } });
    await mounted.wrapper.get('[data-testid="send"]').trigger('click');
    await flush();
    expect(reviewed).toEqual([]);
    expect(mounted.wrapper.vm.uploads.failures.value).toHaveLength(1);
  });
});
