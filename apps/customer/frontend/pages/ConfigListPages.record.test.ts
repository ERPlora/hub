// Customers → Groups, Tags and Custom fields (CUSTOMER-F27, F28, F29): a row opens its window over the list, and that
// window has an address of its own (`open=<id>&modal=record`, kept by the table): a reload or a link opens it again,
// also when it is not on the page of the list, read by its id. Closing the window takes it out of the address. Only who
// configures the customers, or manages their cards, opens one, as with a tap on its row. The window carries «Copy link» and fills a phone's
// screen; «Add» is the usual sheet, empty and without an address.
import { DataTable, FormModal } from '@erplora/ui/components';
import { afterEach, describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { pageOf } from '../__tests__/fixtures';
import { EMPLOYEE, flush, type MountOptions, mountCustomer, VIEWER } from '../__tests__/mount-customer';
import FieldFormModal from '../components/FieldFormModal.vue';
import GroupFormModal from '../components/GroupFormModal.vue';
import TagFormModal from '../components/TagFormModal.vue';
import FieldListPage from './FieldListPage.vue';
import GroupListPage from './GroupListPage.vue';
import TagListPage from './TagListPage.vue';

afterEach(() => {
  document.body.innerHTML = '';
});

const group = (id: string, name: string) => ({ id, name, description: '', color: 'primary', sort_order: 1, is_active: true, customer_count: 2 });
const tag = (id: string, name: string) => ({ id, name, color: 'primary', is_active: true, customer_count: 2 });
const field = (id: string, name: string) => ({ id, name, field_type: 'text', options: [], is_required: false, sort_order: 1, is_active: true });

const SCREENS = [
  { name: 'Groups', page: GroupListPage, path: '/customer/groups', list: 'customer.group.list', modal: GroupFormModal, prop: 'group', row: group },
  { name: 'Tags', page: TagListPage, path: '/customer/tags', list: 'customer.tag.list', modal: TagFormModal, prop: 'tag', row: tag },
  { name: 'Custom fields', page: FieldListPage, path: '/customer/fields', list: 'customer.field.list', modal: FieldFormModal, prop: 'field', row: field },
];

describe.each(SCREENS)('$name: the record open in its window has its own address', ({ page, path, list, modal, prop, row }) => {
  const ROWS = [row('r1', 'First'), row('r2', 'Second')];
  const ELSEWHERE = row('r9', 'Elsewhere');
  const DETAIL = `/api${path}/detail`;

  async function setup(options: MountOptions = {}) {
    const m = await mountCustomer(page, { path, attachTo: document.body, ...options });
    const call = await m.live();
    await m.result(call, list as never, pageOf(ROWS));
    const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
    const window = () => m.wrapper.findComponent(modal as Component);
    /** A prop of the window. */
    const said = (name: string) => (window().props() as Record<string, unknown>)[name];
    const shown = () => [said('open'), said(prop)];
    /** The record the table keeps in the address. */
    const record = () => (table().props() as Record<string, unknown>).record;
    return { ...m, table, window, said, shown, record };
  }

  it('a tap on a row opens it in its window and names it to the table, which keeps it in the address', async () => {
    const s = await setup();
    s.table().vm.$emit('rowClick', ROWS[1]);
    await flush();
    expect(s.record()).toBe('r2');
    expect(s.shown()).toEqual([true, ROWS[1]]);
    expect(s.sent()).toEqual([]);
  });

  it('its «Edit» opens the same window at the same address', async () => {
    const s = await setup();
    s.table().vm.$emit('action', { actionId: 'edit', row: ROWS[0] });
    await flush();
    expect([s.record(), ...s.shown()]).toEqual(['r1', true, ROWS[0]]);
  });

  it('a link to one that is not on the page of the list reads it by its id and opens it', async () => {
    const s = await setup({ path: `${path}?open=r9&modal=record`, answers: { [DETAIL]: [200, ELSEWHERE] } });
    await flush();
    expect(s.sent()).toEqual([{ method: 'GET', path: DETAIL, query: { id: 'r9' }, body: undefined }]);
    expect(s.shown()).toEqual([true, ELSEWHERE]);
    expect(s.record()).toBe('r9');
  });

  it('closing the window takes it out of the address', async () => {
    const s = await setup();
    s.table().vm.$emit('rowClick', ROWS[0]);
    await flush();
    s.window().vm.$emit('update:open', false);
    await flush();
    expect([s.record(), s.said('open')]).toEqual([null, false]);
  });

  it('who only sees the customers gets no window from a link, and nothing is read', async () => {
    const s = await setup({ session: VIEWER, path: `${path}?open=r1&modal=record` });
    await flush();
    expect(s.window().exists()).toBe(false);
    expect([s.record(), s.sent()]).toEqual([null, []]);
  });

  it('whoever manages the cards opens it from a link too, as a tap on its row', async () => {
    const s = await setup({ session: EMPLOYEE, path: `${path}?open=r1&modal=record`, answers: { [DETAIL]: [200, ROWS[0]] } });
    await flush();
    expect([s.record(), ...s.shown()]).toEqual(['r1', true, ROWS[0]]);
  });

  it('the window carries «Copy link» and fills a phone; «Add» is the sheet without it and without an address', async () => {
    const s = await setup();
    const form = () => s.window().findComponent(FormModal);
    s.table().vm.$emit('rowClick', ROWS[0]);
    await flush();
    expect([form().props('copyLink'), form().props('phoneLayout')]).toEqual([true, 'fullscreen']);
    s.window().vm.$emit('update:open', false);
    await flush();
    s.table().vm.$emit('add');
    await flush();
    expect([s.said(prop), s.said('open'), form().props('copyLink'), form().props('phoneLayout')]).toEqual([null, true, false, 'sheet']);
    expect(s.record()).toBeNull();
  });
});
