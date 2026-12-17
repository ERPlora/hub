// Customers → Tags (WORKBOOK «Pantallas · Etiquetas»; CUSTOMER-F28): the live `customer.tag.list` in
// a server-side DataTable — Name, Color, Customers, Active —, «Search tag…» and the active filter behind the table's funnel;
// the same actions as Groups.
import { DataTable, EmptyState } from '@erplora/ui/components';
import { AppPage } from '@erplora/ui/shell';
import { columnHeaders, downloadList, listQueryOf, openRow, provideListTools } from '@erplora/ui/testing/data-table';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { pageOf } from '../__tests__/fixtures';
import { EMPLOYEE, flush, MANAGER, type MountOptions, mountCustomer, VIEWER } from '../__tests__/mount-customer';
import EntityDeleteDialog from '../components/EntityDeleteDialog.vue';
import TagFormModal from '../components/TagFormModal.vue';
import type { TagRow } from '../operations/tags';
import TagListPage from './TagListPage.vue';
import { listFillProblems } from '../../../../frontend/testing/list-fill';
import { layOutPhone } from '../../../../frontend/testing/table-box';

afterEach(() => {
  document.body.innerHTML = '';
});

const LIST = 'customer.tag.list';
const tag = (id: string, name: string, extra: Partial<TagRow> = {}): TagRow => ({ id, name, color: 'success', is_active: true, customer_count: 2, ...extra });
const PAGE = pageOf([tag('t1', 'Loyal'), tag('t2', 'Odd', { color: '#ff00aa', is_active: false })]);

async function setup(options: MountOptions = {}) {
  const m = await mountCustomer(TagListPage, { path: '/customer/tags', attachTo: document.body, ...options });
  const call = await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const find = (id: string) => m.wrapper.find(`[data-testid="${id}"]`);
  return { ...m, call, table, prop, find, show: (page: unknown) => m.result(call, LIST, page) };
}

describe('TagListPage', () => {
  it('on a phone, the name and how many customers wear it; the rest waits under the row', async () => {
    layOutPhone();
    const s = await setup();
    await s.show(PAGE);
    expect(columnHeaders(s.wrapper)).toEqual(['Name', 'Customers']);
    expect(await openRow(s.wrapper, 't1')).toEqual({ Color: 'Green', Active: 'Yes' });
  });

  it('is «Customer tags», following the tags by name', async () => {
    const s = await setup();
    expect(s.wrapper.findComponent(AppPage).props('title')).toBe('Customer tags');
    expect(s.params(LIST)).toEqual([{ sort: 'name', descending: false, limit: 50, offset: 0 }]);
  });

  it('paints Name, Color (its name), Customers and Active', async () => {
    const s = await setup();
    await s.show(PAGE);
    expect(s.prop<{ key: string; label: string }[]>('columns').map((c) => [c.key, c.label])).toEqual([
      ['name', 'Name'],
      ['color', 'Color'],
      ['customer_count', 'Customers'],
      ['is_active', 'Active'],
    ]);
    expect(s.wrapper.findAll('[data-testid="customer-tags-color"]').map((c) => c.text())).toEqual(['Green', '#ff00aa']);
    expect(s.wrapper.findAll('[data-testid="customer-tags-active"]').map((c) => c.text())).toEqual(['Yes', 'No']);
  });

  it('filters by color and by active behind the table funnel, on their columns', async () => {
    const s = await setup();
    await s.show(PAGE);
    expect(s.find('customer-tags-filters-toggle').exists()).toBe(true);
    type Filter = { type: string; options?: Array<{ value: string; label: string }> };
    const columns = s.prop<Array<{ key: string; filter?: Filter }>>('columns');
    expect(columns.filter((c) => c.filter).map((c) => [c.key, c.filter?.type])).toEqual([
      ['color', 'select'],
      ['is_active', 'select'],
    ]);
    expect(columns.find((c) => c.key === 'color')?.filter?.options?.map((o) => o.label)).toEqual([
      'Blue',
      'Light blue',
      'Purple',
      'Green',
      'Yellow',
      'Red',
      'Grey',
      'Black',
    ]);
    expect(columns.find((c) => c.key === 'is_active')?.filter?.options).toEqual([
      { value: 'true', label: 'Active' },
      { value: 'false', label: 'Not active' },
    ]);
    await s.find('customer-tags-filters-toggle').trigger('click');
    await flush();
    const panel = s.find('customer-tags-filters-panel');
    panel.get('[data-testid="customer-tags-filter-is_active"]').element.dispatchEvent(new CustomEvent('ionChange', { detail: { value: 'false' } }));
    await flush();
    await panel.get('[data-testid="customer-tags-filters-apply"]').trigger('click');
    await flush();
    expect(s.params(LIST)).toEqual([{ is_active: false, sort: 'name', descending: false, limit: 50, offset: 0 }]);
    expect(s.find('customer-tags-filters-count').text()).toBe('1');
    s.table().vm.$emit('update:filters', { color: 'danger' });
    await flush();
    expect(s.params(LIST).at(-1)).toEqual({ color: 'danger', sort: 'name', descending: false, limit: 50, offset: 0 });
  });

  it('downloads the tags with the filters, the search and the order the list has set, each color by its name', async () => {
    const exportList = vi.fn(async () => undefined);
    const s = await setup({ provide: provideListTools({ exportList }) });
    await s.show(PAGE);
    s.table().vm.$emit('update:filters', { color: 'success', is_active: 'true' });
    s.table().vm.$emit('update:search', ' loy ');
    await flush();
    expect(listQueryOf(s.wrapper)).toEqual({
      operation: 'customer.tag.list',
      params: { color: 'success', is_active: true, search: 'loy', sort: 'name', descending: false },
    });
    const { columns } = await downloadList(s.wrapper, 'xlsx');
    expect(exportList).toHaveBeenCalledOnce();
    const texts = Object.fromEntries(columns.map((column) => [column.key, column.options]));
    expect(texts.color).toMatchObject({ success: 'Green', danger: 'Red' });
    expect(texts.is_active).toEqual({ true: 'Active', false: 'Not active' });
  });

  it('«Add», «Edit» and the row open the tag\'s dialog; «Delete» asks in its own', async () => {
    const s = await setup();
    await s.show(PAGE);
    await s.wrapper.get('[data-testid="customer-tags-add"]').trigger('click');
    expect(s.wrapper.findComponent(TagFormModal).props()).toMatchObject({ open: true, tag: null });
    s.wrapper.findComponent(TagFormModal).vm.$emit('update:open', false);
    await flush();
    s.table().vm.$emit('action', { actionId: 'edit', row: PAGE.rows[0] });
    await flush();
    expect(s.wrapper.findComponent(TagFormModal).props('tag')).toEqual(PAGE.rows[0]);
    s.table().vm.$emit('action', { actionId: 'delete', row: PAGE.rows[1] });
    await flush();
    expect(s.wrapper.findComponent(EntityDeleteDialog).props()).toMatchObject({ kind: 'tags', target: { id: 't2', name: 'Odd' } });
  });

  it('the manager does not delete; the employee adds and edits with a manager’s approval, never deletes', async () => {
    const manager = await setup({ session: MANAGER });
    await manager.show(PAGE);
    expect(manager.prop<{ id: string }[]>('actions').map((a) => a.id)).toEqual(['edit']);
    const employee = await setup({ session: EMPLOYEE });
    await employee.show(PAGE);
    expect(employee.prop<{ id: string }[]>('actions').map((a) => a.id)).toEqual(['edit']);
    expect(employee.wrapper.find('[data-testid="customer-tags-add"]').exists()).toBe(true);
  });

  it('who only views neither adds, edits nor deletes', async () => {
    const viewer = await setup({ session: VIEWER });
    await viewer.show(PAGE);
    expect(viewer.prop<{ id: string }[]>('actions')).toEqual([]);
    expect(viewer.wrapper.find('[data-testid="customer-tags-add"]').exists()).toBe(false);
  });

  it('empty: «No tags.»; Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show(pageOf([]));
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('Sin etiquetas.');
    expect(s.wrapper.findComponent(AppPage).props('title')).toBe('Etiquetas de clientes');
  });

  it('wears the product’s icon, pricetags, on the empty list', async () => {
    const s = await setup();
    await s.show(pageOf([]));
    expect(s.wrapper.findComponent(EmptyState).props('icon')).toBe('pricetags');
  });
});

describe('TagListPage: the list fills the page', () => {
  it('AppPage `fill` and its DataTable `fill`, only stacks between them: from the topbar to the tabbar', async () => {
    const s = await setup();
    expect(listFillProblems(s.wrapper)).toEqual([]);
  });
});
