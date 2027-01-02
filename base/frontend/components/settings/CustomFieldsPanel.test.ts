// Settings › Custom fields (BASE-F145): the records are picked above and their fields listed live below — Name, Type,
// Required, Order, Active —, with the search and the filters of the table; «Add», «Edit» and «Delete».
import { ConfirmDialog, DataTable, EmptyState } from '@erplora/ui/components';
import { toastSuccess } from '@erplora/ui/shell';
import { columnHeaders, downloadList, listQueryOf, openRow, provideListTools } from '@erplora/ui/testing/data-table';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { BYE, flush, memoryRouter, mountInShell, overBase, type ShellMountOptions } from '../../__tests__/mount-in-shell';
import { OWNER } from '../../__tests__/mount-base';
import type { CustomFieldRow } from '../../../../frontend/generated/operation-types/base';
import { layOutPhone } from '../../../../frontend/testing/table-box';
import CustomFieldModal from './CustomFieldModal.vue';
import CustomFieldsPanel from './CustomFieldsPanel.vue';

afterEach(() => {
  document.body.innerHTML = '';
});

const LIST = 'base.record_field.list';
const ENTITIES = [
  { entity: 'customer.customer', label: 'Customers' },
  { entity: 'inventory.product', label: 'Products' },
];
const field = (id: string, name: string, extra: Partial<CustomFieldRow> = {}): CustomFieldRow => ({
  id, entity: 'customer.customer', name, field_type: 'text', options: [], is_required: false, sort_order: 0, is_active: true, ...extra,
});
const pageOf = (rows: CustomFieldRow[]) => ({ rows, total: rows.length, limit: 50, offset: 0 });
const PAGE = pageOf([field('f1', 'Allergies', { field_type: 'textarea', is_required: true }), field('f2', 'Dye', { field_type: 'select' })]);
const FIRST = { entity: 'customer.customer', sort: 'sort_order', descending: false, limit: 50, offset: 0 };

async function setup({ entities = ENTITIES, ...options }: ShellMountOptions & { entities?: typeof ENTITIES } = {}) {
  const session = { ...OWNER, permissions: [...OWNER.permissions, 'base.configure_custom_fields'] };
  const m = await mountInShell(CustomFieldsPanel, { attachTo: document.body, ...options }, { path: '/settings#fields', session, messages: overBase({}, {}), router: memoryRouter() });
  const call = await m.live();
  await m.resultOn(call, 'base.record_field.entities', { entities });
  await flush();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const params = () => m.client.stream.subscriptions(LIST).map((sub) => sub.params);
  return { ...m, table, prop, params, show: async (page: unknown) => { await m.reopen(); await m.result(LIST, page); } };
}

describe('CustomFieldsPanel', () => {
  it('opens with the first records the apps offer, and follows the fields of the ones picked', async () => {
    const s = await setup();
    const picker = s.wrapper.get('[data-testid="custom-fields-entity"]');
    expect(picker.findAll('ion-select-option').map((o) => o.text())).toEqual(['Customers', 'Products']);
    expect(s.params()).toContainEqual(FIRST);
    s.wrapper.findComponent({ name: 'IonSelect' }).vm.$emit('update:modelValue', 'inventory.product');
    await flush();
    expect(s.params()).toContainEqual({ ...FIRST, entity: 'inventory.product' });
    expect(s.router.currentRoute.value.fullPath).toBe('/settings?of=inventory.product#fields');
    expect(s.wrapper.findComponent(CustomFieldModal).props('entity')).toBe('inventory.product');
  });

  it('without the connection, a search not read yet says it loads, never «No results» nor the rows before', async () => {
    const s = await setup();
    await s.show(PAGE);
    s.net.lastStream().push(BYE);
    await flush();
    s.table().vm.$emit('update:search', 'size');
    await flush();
    expect(s.prop('loading')).toBe(true);
    expect(s.wrapper.findComponent(EmptyState).exists()).toBe(false);
    await s.clock.advance(3000);
    await s.result(LIST, pageOf([]));
    expect(s.prop('loading')).toBe(false);
    expect(s.wrapper.findComponent(EmptyState).exists()).toBe(true);
  });

  it('says so when no app that is on takes custom fields', async () => {
    const s = await setup({ entities: [], locale: 'es' });
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('Ninguna de tus apps admite campos personalizados');
    expect(s.table().exists()).toBe(false);
  });

  it('paints Name, Type, Required, Order and Active', async () => {
    const s = await setup();
    await s.show(PAGE);
    expect(s.prop<{ label: string }[]>('columns').map((c) => c.label)).toEqual(['Name', 'Type', 'Required', 'Order', 'Active']);
    expect(s.wrapper.findAll('[data-testid="custom-fields-type"]').map((c) => c.text())).toEqual(['Long text', 'Select']);
    expect(s.wrapper.findAll('[data-testid="custom-fields-required"]').map((c) => c.text())).toEqual(['Yes', 'No']);
  });

  it('filters by type, required and active on the server, and downloads what it lists', async () => {
    const exportList = vi.fn(async () => undefined);
    const s = await setup({ provide: provideListTools({ exportList }) });
    await s.show(PAGE);
    s.table().vm.$emit('update:filters', { field_type: 'select', is_required: 'true', is_active: 'false' });
    s.table().vm.$emit('update:search', ' dye ');
    await flush();
    const asked = { entity: 'customer.customer', field_type: 'select', is_required: true, is_active: false, search: 'dye', sort: 'sort_order', descending: false };
    expect(listQueryOf(s.wrapper)).toEqual({ operation: LIST, params: asked });
    const request = await downloadList(s.wrapper, 'pdf');
    expect(request.columns.find((c) => c.key === 'field_type')?.options).toMatchObject({ select: 'Select', textarea: 'Long text' });
  });

  it('«Add» opens the window empty, for the records picked', async () => {
    const s = await setup();
    await s.show(PAGE);
    await s.wrapper.get('[data-testid="custom-fields-add"]').trigger('click');
    expect(s.wrapper.findComponent(CustomFieldModal).props()).toMatchObject({ open: true, field: null, entity: 'customer.customer' });
  });

  it('a tap on a row opens the window with its field, which the address keeps', async () => {
    const s = await setup();
    await s.show(PAGE);
    s.table().vm.$emit('rowClick', PAGE.rows[1]);
    await flush();
    expect(s.wrapper.findComponent(CustomFieldModal).props('field')).toEqual(PAGE.rows[1]);
    expect(s.prop('record')).toBe('f2');
  });

  it('«Delete» asks first, saying the values go too, and then deletes it', async () => {
    const s = await setup({ answers: { '/api/custom-fields/delete': [200, { id: 'f2' }] } });
    await s.show(PAGE);
    s.table().vm.$emit('action', { actionId: 'delete', row: PAGE.rows[1] });
    await flush();
    const question = s.wrapper.findComponent(ConfirmDialog);
    expect(question.props()).toMatchObject({ open: true, message: 'Delete Dye? The values saved in it are deleted too.' });
    question.vm.$emit('confirm');
    await flush();
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/custom-fields/delete', query: {}, body: { id: 'f2' } }]);
    expect(toastSuccess).toHaveBeenCalledWith('Field Dye deleted');
    expect(question.props('open')).toBe(false);
  });

  it('on a phone keeps the name and its type; the rest waits under the row', async () => {
    layOutPhone();
    const phone = await setup();
    await phone.show(PAGE);
    expect(columnHeaders(phone.wrapper)).toEqual(['Name', 'Type']);
    expect(await openRow(phone.wrapper, 'f1')).toEqual({ Required: 'Yes', Order: '0', Active: 'Yes' });
  });

  it('says the fields could not load, with Retry, when the server answers the live connection with an error before they came', async () => {
    const session = { ...OWNER, permissions: [...OWNER.permissions, 'base.configure_custom_fields'] };
    const m = await mountInShell(CustomFieldsPanel, { attachTo: document.body }, { path: '/settings#fields', session, messages: overBase({}, {}), router: memoryRouter() });
    m.net.refuseLive(() => new Response('Service unavailable', { status: 503 }));
    await m.clock.advance(150);
    await flush();
    const props = m.wrapper.findComponent(DataTable as unknown as Component).props() as Record<string, unknown>;
    expect([props.loading, typeof props.error]).toEqual([false, 'string']);
  });
});
