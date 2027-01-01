// The «Discount rules» table of Price Lists (PRICING-F09 to F12 and F17): the live `pricing.rule.list` in a
// server-side DataTable — Name, Code, Type, Value (with its unit), Applies to, Validity, Priority and
// Status —, «Search code or name…», column filters, 50 a page by name. Whoever manages gets «+», Edit,
// Deactivate (asking first), Activate and Delete (asking first).
import { ConfirmDialog, EmptyState } from '@erplora/ui/components';
import { columnHeaders, openRow } from '@erplora/ui/testing/data-table';
import { toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import type { BusinessOut } from '../../../../frontend/generated/operation-types/base';
import { business, POLISH, rule } from '../__tests__/fixtures';
import { click, EMPLOYEE, flush, mountPricing, type MountOptions, page, settle } from '../__tests__/mount-pricing';
import { itActivatesOnce, itKeepsDeleteInTheRowMenu, itRetriesAFailedLoad, itStartsOnTheActiveOnes, tableOf } from '../__tests__/table-checks';
import RuleFormModal from './RuleFormModal.vue';
import RulesTable from './RulesTable.vue';
import { layOutPhone } from '../../../../frontend/testing/table-box';

const OP = 'pricing.rule.list';
const TEN = rule();
const FIX = rule({ id: 'r2', code: 'FIX', name: 'Fifty off', rule_type: 'fixed', percent: null, amount: 50, value: '€0.50 per unit', applies_to: 'product', applies_to_label: 'Shampoo', product_id: 'p1', product_name: 'Shampoo', priority: 5 });
const OFF = rule({ id: 'r3', code: 'OFF', name: 'Old', rule_type: 'buy_x_get_y', percent: null, buy_quantity: 2, get_quantity: 1, value: 'Buy 2, get 1', is_active: false, customer_group_id: 'g1', customer_group_name: 'VIP', applies_to_label: 'Everything · VIP', valid_until: '2026-06-30', validity: 'Until Jun 30, 2026' });


/** The table live, with the hub's business answered. */
async function setup(options: MountOptions = {}, owner: BusinessOut = business()) {
  const m = await mountPricing(RulesTable, { business: owner, ...options });
  await m.live();
  return tableOf(m, 'pricing-rules', OP);
}

/** The rule's «Delete» confirmation (open or closed). */
function deleteDialog(s: { wrapper: { findAllComponents: (c: Component) => Array<{ props: (n: string) => unknown }> } }) {
  return s.wrapper.findAllComponents(ConfirmDialog as unknown as Component).find((d) => d.props('testid') === 'pricing-rules-delete')!;
}

describe('RulesTable', () => {
  it('follows the rules by name, 50 from the first', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ status: 'active', sort: 'name', dir: 'asc', limit: 50, offset: 0 }]);
    await s.show(page([TEN, FIX]));
    expect(s.table().props()).toMatchObject({ serverSide: true, searchable: true, testid: 'pricing-rules', total: 2 });
    expect(s.prop<{ add: string }>('labels').add).toBe('New discount rule');
  });

  it('paints Name, Code, Type, Value with its unit, Applies to, Validity, Priority and Status', async () => {
    const s = await setup();
    await s.show(page([TEN, FIX, OFF]));
    expect(s.prop<Array<{ key: string; label: string; sortable?: boolean }>>('columns').map((c) => [c.key, c.label, !!c.sortable])).toEqual([
      ['name', 'Name', true],
      ['code', 'Code', true],
      ['rule_type', 'Type', true],
      ['value', 'Value', false],
      ['applies_to', 'Applies to', false],
      ['validity', 'Validity', false],
      ['priority', 'Priority', true],
      ['status', 'Status', false],
    ]);
    expect(s.cells(TEN.id)).toEqual(['Ten off', 'TEN', 'Percentage', '10%', 'Everything', 'Always', '100', 'Active']);
    expect(s.cells(FIX.id).slice(2, 5)).toEqual(['Amount per unit', '€0.50 per unit', 'Shampoo']);
    expect(s.cells(OFF.id).slice(2)).toEqual(['Buy X, get Y', 'Buy 2, get 1', 'Everything · VIP', 'Until Jun 30, 2026', '100', 'Inactive']);
  });

  it('on a phone keeps the name, the value and what it applies to; the rest waits under the row', async () => {
    layOutPhone();
    const s = await setup({ session: EMPLOYEE });
    await s.show(page([TEN]));
    expect(columnHeaders(s.wrapper)).toEqual(['Name', 'Value', 'Applies to']);
    expect(await openRow(s.wrapper, TEN.id)).toEqual({ Code: 'TEN', Type: 'Percentage', Validity: 'Always', Priority: '100', Status: 'Active' });
  });

  it('filters by column and searches and sorts on the server', async () => {
    const s = await setup();
    s.table().vm.$emit('filtersChange', { code: 't', rule_type: 'percent', applies_to: 'all', status: 'inactive' });
    s.table().vm.$emit('sortChange', { sort: 'priority', dir: 'asc' });
    s.table().vm.$emit('update:search', 'ten');
    await flush();
    expect(s.params(OP)).toEqual([
      { code: 't', rule_type: 'percent', applies_to: 'all', status: 'inactive', search: 'ten', sort: 'priority', dir: 'asc', limit: 50, offset: 0 },
    ]);
  });

  itStartsOnTheActiveOnes(setup, OP, 'rule');

  it('searches at most the 120 characters the server takes', async () => {
    const s = await setup();
    s.table().vm.$emit('update:search', 'x'.repeat(250));
    await flush();
    expect(s.params(OP)).toEqual([expect.objectContaining({ search: 'x'.repeat(120) })]);
  });

  it('with only the default filter, an empty answer is «No discount rules.», not a search without results', async () => {
    const s = await setup();
    await s.show(page([]));
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No discount rules.');
    s.table().vm.$emit('filtersChange', { status: 'active' });
    await flush();
    await s.show(page([]));
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No discount rules.');
  });

  itRetriesAFailedLoad(setup, OP, 'The discount rules could not be loaded.', page([TEN]));
  itKeepsDeleteInTheRowMenu(setup, page([TEN]));
  itActivatesOnce(setup, { firstPage: page([TEN, OFF]), row: OFF, path: '/api/pricing/rules/activate', errorTestid: 'pricing-rules-row-error' });

  it('no rule at all says «No discount rules.»', async () => {
    const s = await setup();
    await s.show(page([]));
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No discount rules.');
  });

  it('«+» and Edit open the form; Deactivate asks first; Activate runs at once', async () => {
    const s = await setup();
    await s.show(page([TEN, OFF]));
    expect(s.shownFor(TEN)).toEqual(['edit', 'deactivate', 'delete']);
    expect(s.shownFor(OFF)).toEqual(['edit', 'activate', 'delete']);
    s.table().vm.$emit('add');
    await flush();
    expect(s.wrapper.findComponent(RuleFormModal).props()).toMatchObject({ open: true, rule: null });
    s.table().vm.$emit('action', { actionId: 'edit', row: TEN });
    await flush();
    expect(s.wrapper.findComponent(RuleFormModal).props('rule')).toEqual(TEN);
    s.table().vm.$emit('action', { actionId: 'deactivate', row: TEN });
    await settle();
    expect(s.inDoc('pricing-rules-deactivate')?.textContent).toContain('Ten off will stop applying to new sales.');
    s.answer(200, { ...TEN, is_active: false });
    await click(s.inDoc('pricing-rules-deactivate-submit'));
    s.table().vm.$emit('action', { actionId: 'activate', row: OFF });
    await flush();
    expect(s.sent().map((call) => [call.path, call.body])).toEqual([
      ['/api/pricing/rules/deactivate', { id: 'r1' }],
      ['/api/pricing/rules/activate', { id: 'r3' }],
    ]);
    // «Status» folds away on a narrow screen: each change says which rule and what it is now.
    expect(vi.mocked(toastSuccess).mock.calls.map(([said]) => said)).toEqual([`${TEN.name}: Inactive.`, `${OFF.name}: Active.`]);
  });

  it('Delete asks first, runs and closes; a rule someone else deleted first is refused inside the dialog', async () => {
    const s = await setup();
    await s.show(page([TEN, OFF]));
    s.table().vm.$emit('action', { actionId: 'delete', row: OFF });
    await settle();
    const dialog = s.inDoc('pricing-rules-delete');
    expect(dialog?.getAttribute('aria-label')).toBe(`Delete ${OFF.name}?`);
    expect(dialog?.textContent).toContain(`${OFF.name} disappears and stops applying to new sales. Sales already made do not change.`);
    s.answer(404, { error: { code: 'pricing.rule_not_found', message: 'This discount rule does not exist.' } });
    await click(s.inDoc('pricing-rules-delete-submit'));
    expect(s.inDoc('pricing-rules-delete-error')?.textContent).toContain('This discount rule does not exist.');
    expect(deleteDialog(s).props('open')).toBe(true);
    s.answer(200, { id: OFF.id, code: OFF.code });
    await click(s.inDoc('pricing-rules-delete-submit'));
    expect(s.sent().map((call) => [call.path, call.body])).toEqual([
      ['/api/pricing/rules/delete', { id: OFF.id }],
      ['/api/pricing/rules/delete', { id: OFF.id }],
    ]);
    expect(deleteDialog(s).props('open')).toBe(false);
    // A deleted rule leaves the list: nothing says what it is now.
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('a refused deactivation stays in its dialog and says nothing else', async () => {
    const s = await setup();
    await s.show(page([TEN]));
    s.table().vm.$emit('action', { actionId: 'deactivate', row: TEN });
    await settle();
    s.answer(409, { error: { code: 'pricing.refused', message: 'This discount rule is already inactive.' } });
    await click(s.inDoc('pricing-rules-deactivate-submit'));
    expect(s.inDoc('pricing-rules-deactivate')?.textContent).toContain('This discount rule is already inactive.');
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('an employee reads the rules without acting on them', async () => {
    const s = await setup({ session: EMPLOYEE });
    await s.show(page([TEN]));
    expect([s.prop('addable'), s.shownFor(TEN)]).toEqual([false, []]);
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show(page([{ ...FIX, value: '0,50\u00a0€ por unidad' }]));
    expect(s.cells(FIX.id).slice(2, 4)).toEqual(['Importe por unidad', '0,50 € por unidad']);
    s.table().vm.$emit('action', { actionId: 'delete', row: FIX });
    await settle();
    expect(s.inDoc('pricing-rules-delete')?.getAttribute('aria-label')).toBe(`¿Borrar ${FIX.name}?`);
    expect(s.inDoc('pricing-rules-delete')?.textContent).toContain(
      `${FIX.name} desaparece y deja de aplicarse a las ventas nuevas. Las ventas ya hechas no cambian.`,
    );
  });

  it('an amount per unit is in the business’s currency: in Poland, zlotys and no euro', async () => {
    const s = await setup({ locale: 'es' }, business(POLISH));
    await s.show(page([{ ...FIX, currency: 'PLN', value: '0,50\u00a0PLN por unidad' }]));
    expect(s.cells(FIX.id).slice(2, 4)).toEqual(['Importe por unidad', '0,50 PLN por unidad']);
    expect(s.wrapper.text()).not.toContain('€');
  });

  it('paints the value in the server’s words, the ones the downloaded file writes (hub#4939)', async () => {
    const s = await setup();
    await s.show(page([rule({ percent: '10.00', value: '10% off each line' })]));
    expect(s.cells('r1')[3]).toBe('10% off each line');
  });
});
