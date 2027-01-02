// Taxes → Categories, what is done with a category of the business's own (TAX-F20, TAX-F21): «Edit» opens it in its
// form window; «Deactivate» asks first and says what it means for what still has it; «Restore» brings a deactivated one
// back without asking. Status (Active to begin with · Deactivated · All) reaches the deactivated ones. A factory
// category offers nothing, and whoever only looks gets no action and no window.
import { ConfirmDialog, DataTable } from '@erplora/ui/components';
import { toastError } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import type { CategoryRowOut } from '../../../../frontend/generated/operation-types/tax';
import { click, EMPLOYEE, flush, type MountOptions, mountTax, settle } from '../__tests__/mount-tax';
import CategoryFormModal from '../components/CategoryFormModal.vue';
import CategoriesPage from './CategoriesPage.vue';

const OP = 'tax.category.list';

const category = (key: string, over: Partial<CategoryRowOut> = {}): CategoryRowOut => ({
  id: `id-${key}`,
  key,
  name: key,
  description: '',
  display_name: key,
  display_description: '',
  is_system: false,
  is_active: true,
  rate_pct: '10.00',
  operation_class: 'subject',
  rate_label: '10%',
  ...over,
});

const FOOD = category('restaurant.food', { display_name: 'Restaurant — food', is_system: true });
const BOOKS = category('product.books', { name: 'Libors', display_name: 'Libors' });
const OLD = category('product.old', { display_name: 'Old', is_active: false });
const page = (...rows: CategoryRowOut[]) => ({ rows, total: rows.length, limit: 50, offset: 0 });

async function setup(options: MountOptions = {}) {
  const m = await mountTax(CategoriesPage, options);
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const modal = () => m.wrapper.findComponent(CategoryFormModal);
  const button = (key: string, action: string) => m.find(`tax-categories-row-${key}-${action}`);
  async function action(key: string, actionId: string) {
    await button(key, actionId).trigger('click');
    await settle();
  }
  async function status(value: string) {
    m.find('tax-categories-status').element.dispatchEvent(new CustomEvent('ionChange', { detail: { value } }));
    await flush();
  }
  return { ...m, table, prop, modal, button, action, status };
}

describe('CategoriesPage: Status (TAX-F21)', () => {
  it('beside the funnel, «Active» to begin with: the list asks for the deactivated ones, and back', async () => {
    const s = await setup();
    await s.result(OP, page(FOOD, BOOKS));
    expect((s.find('tax-categories-status').element as HTMLElement & { value?: unknown }).value).toBe('active');
    await s.status('inactive');
    expect(s.params(OP)).toEqual([{ status: 'inactive', sort: 'key', dir: 'asc', limit: 50, offset: 0 }]);
    await s.status('active');
    expect(s.params(OP)).toEqual([{ sort: 'key', dir: 'asc', limit: 50, offset: 0 }]);
  });

  it('goes to the address beside the search, and «Active» leaves it clean', async () => {
    const s = await setup({ path: '/tax/categories?search=books' });
    await s.status('inactive');
    expect(s.router.currentRoute.value.query).toEqual({ search: 'books', status: 'inactive' });
    await s.status('active');
    expect(s.router.currentRoute.value.query).toEqual({ search: 'books' });
  });

  it('a reload or a link opens the list with the status and the page of its address', async () => {
    const s = await setup({ path: '/tax/categories?status=inactive&page=2' });
    expect((s.find('tax-categories-status').element as HTMLElement & { value?: unknown }).value).toBe('inactive');
    expect(s.params(OP)).toEqual([{ status: 'inactive', sort: 'key', dir: 'asc', limit: 50, offset: 50 }]);
    await s.result(OP, page());
    expect(s.find('tax-categories-empty').text()).toContain('No results');
  });
});

describe('CategoriesPage: the row actions (TAX-F20, TAX-F21)', () => {
  it('an own active category offers Edit and Deactivate; a deactivated one Edit and Restore; a factory one nothing', async () => {
    const s = await setup();
    expect(s.prop<Array<{ id: string; label: string; icon: string; color?: string }>>('actions').map((a) => [a.id, a.label, a.icon, a.color ?? null])).toEqual([
      ['edit', 'Edit', 'create-outline', null],
      ['deactivate', 'Deactivate', 'ban-outline', 'danger'],
      ['restore', 'Restore', 'arrow-undo-outline', 'success'],
    ]);
    await s.result(OP, page(FOOD, BOOKS, OLD));
    expect(['edit', 'deactivate', 'restore'].map((id) => s.button('product.books', id).exists())).toEqual([true, true, false]);
    expect(['edit', 'deactivate', 'restore'].map((id) => s.button('product.old', id).exists())).toEqual([true, false, true]);
    expect(['edit', 'deactivate', 'restore'].map((id) => s.button('restaurant.food', id).exists())).toEqual([false, false, false]);
    expect(s.button('product.books', 'edit').attributes('aria-label')).toBe('Edit: Libors');
  });

  it('«Deactivate» asks first, saying what it means, then sends tax.category.deactivate and closes', async () => {
    const s = await setup();
    await s.result(OP, page(BOOKS));
    await s.action('product.books', 'deactivate');
    expect(s.wrapper.findComponent(ConfirmDialog).props()).toMatchObject({
      open: true,
      title: 'Deactivate tax category',
      message:
        'It will no longer be offered when choosing the tax category of a product, a service or a menu, and whatever still has it cannot be sold until it gets another one or you restore this one. Quotes and orders that already have it cannot be invoiced until you restore it. What was already sold does not change.',
      confirmLabel: 'Deactivate category',
      tone: 'danger',
      testid: 'tax-category-deactivate',
    });
    expect(s.sent()).toEqual([]);
    s.answer(200, { ...BOOKS, is_active: false });
    await click(s.inDoc('tax-category-deactivate-submit'));
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/tax/categories/deactivate', query: {}, body: { tax_category_key: 'product.books' } }]);
    expect(s.wrapper.findComponent(ConfirmDialog).props('open')).toBe(false);
  });

  it('a refused deactivation is said in the question, which stays open', async () => {
    const s = await setup();
    await s.result(OP, page(BOOKS));
    s.answer(409, { error: { code: 'tax.category_already_inactive', message: 'That tax category is already deactivated.' } });
    await s.action('product.books', 'deactivate');
    await click(s.inDoc('tax-category-deactivate-submit'));
    expect([s.wrapper.findComponent(ConfirmDialog).props('open'), s.inDoc('tax-category-deactivate-error')?.textContent]).toEqual([
      true,
      expect.stringContaining('That tax category is already deactivated.'),
    ]);
  });

  it('«Restore» needs no confirmation; a refusal shows in a toast with the server’s words', async () => {
    const s = await setup();
    await s.status('inactive');
    await s.result(OP, page(OLD));
    s.answer(409, { error: { code: 'tax.category_already_active', message: 'That tax category is already active.' } });
    await s.action('product.old', 'restore');
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/tax/categories/activate', query: {}, body: { tax_category_key: 'product.old' } }]);
    expect(toastError).toHaveBeenCalledWith('That tax category is already active.');
  });

  it('whoever only looks gets no action and no window', async () => {
    const s = await setup({ session: EMPLOYEE });
    await s.result(OP, page(BOOKS));
    expect(s.prop('actions')).toEqual([]);
    expect(s.modal().exists()).toBe(false);
  });
});

describe('CategoriesPage: «Edit» and «+» open the form window (TAX-F20, TAX-F02)', () => {
  it('«Edit» opens the window on that category, and closing it leaves it closed', async () => {
    const s = await setup();
    await s.result(OP, page(BOOKS));
    await s.action('product.books', 'edit');
    expect([s.modal().props('open'), s.modal().props('category')]).toEqual([true, BOOKS]);
    s.modal().vm.$emit('update:open', false);
    await flush();
    expect(s.modal().props('open')).toBe(false);
  });

  it('«+» opens it empty, for a new one', async () => {
    const s = await setup();
    await s.result(OP, page(BOOKS));
    s.table().vm.$emit('add');
    await flush();
    expect([s.modal().props('open'), s.modal().props('category')]).toEqual([true, null]);
  });
});
