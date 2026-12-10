// Services → Categories (SERVICE-F07): a category opens in a window over the list, and that window has an address of
// its own (`open=<id>&modal=record`, kept by the table): a reload or a link opens it again, also when it is not on the
// page of the list, read from the server. Closing the window clears it; Back clears it and the window closes. Only who
// may change a category opens it, as with a tap on its row. The window carries «Copy link» and fills a phone's screen;
// «New category» has no address yet, so it is the usual sheet without it.
import { DataTable, FormModal } from '@erplora/ui/components';
import { toastError } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { EMPLOYEE, flush, type MountOptions, mountService, page } from '../__tests__/mount-service';
import { category } from '../__tests__/category';
import CategoryFormModal from '../components/CategoryFormModal.vue';
import CategoriesPage from './CategoriesPage.vue';

const OP = 'service.category.list';
const DETAIL = '/api/service/categories/detail';
const ROWS = [category('c1'), category('c2', { name: 'Colour', sort_order: 2 })];
const NAILS = category('c9', { name: 'Nails', sort_order: 9 });

async function setup(options: MountOptions = {}) {
  const m = await mountService(CategoriesPage, { path: '/service/categories', ...options });
  await m.live();
  await m.result(OP, page(ROWS));
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const modal = () => m.wrapper.findComponent(CategoryFormModal);
  const shown = () => [modal().props('open'), modal().props('category')];
  /** The record the table keeps in the address. */
  const record = () => (table().props() as Record<string, unknown>).record;
  return { ...m, table, modal, shown, record };
}

describe('CategoriesPage: the category open in its window has its own address', () => {
  it('a tap on a row opens the category in its window and names it to the table, which keeps it in the address', async () => {
    const s = await setup();
    s.table().vm.$emit('rowClick', ROWS[1]);
    await flush();
    expect(s.record()).toBe('c2');
    expect(s.shown()).toEqual([true, ROWS[1]]);
    expect(s.sent()).toEqual([]);
  });

  it('a link to a category that is not on the page of the list reads it from the server and opens it', async () => {
    const s = await setup({ path: '/service/categories?open=c9&modal=record', answers: { [DETAIL]: [200, NAILS] } });
    await flush();
    expect(s.sent()).toEqual([{ method: 'GET', path: DETAIL, query: { id: 'c9' }, body: undefined }]);
    expect(s.shown()).toEqual([true, NAILS]);
    expect(s.record()).toBe('c9');
  });

  it('closing the window takes the category out of the address', async () => {
    const s = await setup();
    s.table().vm.$emit('rowClick', ROWS[0]);
    await flush();
    s.modal().vm.$emit('update:open', false);
    await flush();
    expect(s.record()).toBeNull();
  });

  it('Back (the table drops the category from the address) closes the window', async () => {
    const s = await setup();
    s.table().vm.$emit('rowClick', ROWS[0]);
    await flush();
    s.table().vm.$emit('update:record', null);
    await flush();
    expect(s.modal().props('open')).toBe(false);
  });

  it('Back pressed while the category of a link is still being read leaves the window closed when it arrives', async () => {
    let reply: (response: Response) => void = () => undefined;
    const held = () => new Promise<Response>((resolve) => (reply = resolve));
    const s = await setup({ path: '/service/categories?open=c9&modal=record', answers: { [DETAIL]: held } });
    await flush();
    s.table().vm.$emit('update:record', null);
    await flush();
    reply(Response.json(NAILS));
    await flush();
    expect([s.modal().props('open'), s.record()]).toEqual([false, null]);
  });

  it('a category that can no longer be read says why and leaves the list as it was', async () => {
    const missing = { error: { code: 'service.category_not_found', message: 'That category does not exist in this business.' } };
    const s = await setup({ path: '/service/categories?open=c9&modal=record', answers: { [DETAIL]: [404, missing] } });
    await flush();
    expect(toastError).toHaveBeenCalledWith('That category does not exist in this business.');
    expect([s.modal().props('open'), s.record()]).toEqual([false, null]);
  });

  it('who may not change a category does not get its window from a link', async () => {
    const s = await setup({ session: EMPLOYEE, path: '/service/categories?open=c1&modal=record' });
    await flush();
    expect([s.modal().props('open'), s.record()]).toEqual([false, null]);
    expect(s.sent()).toEqual([]);
  });

  it('the window of a category carries «Copy link» and fills a phone; «New category» is the sheet without it', async () => {
    const s = await setup();
    const form = () => s.modal().findComponent(FormModal);
    s.table().vm.$emit('rowClick', ROWS[0]);
    await flush();
    expect([form().props('copyLink'), form().props('phoneLayout')]).toEqual([true, 'fullscreen']);
    s.modal().vm.$emit('update:open', false);
    await flush();
    s.table().vm.$emit('add');
    await flush();
    expect([s.modal().props('category'), form().props('copyLink'), form().props('phoneLayout')]).toEqual([null, false, 'sheet']);
    expect(s.record()).toBeNull();
  });
});
