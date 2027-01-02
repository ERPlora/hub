// The category form (WORKBOOK «Categorías», INVENTORY-F06): «New category» or «Editing category —
// <name>» with the fields of its operation's model: Name, Slug («optional») and «Tax rate» («— (default)» or a tax
// category). «Save» / «Save changes» marks an empty name; an edit sends only what changed (what the screen does not
// show — description, icon, colour, order — is left as it is); a refusal stays in the dialog with each
// message under its field; «Cancel editing» leaves the category as it was.
import { Combo, type ComboOption } from '@erplora/ui/components';
import { afterEach, describe, expect, it } from 'vitest';

import { markedOnPress } from '../../../../base/frontend/__tests__/missing';
import { itTellsTheCorrectedFieldApart, refusingWindow } from '../../../../base/frontend/__tests__/same-words-refusal';
import { category, flush, mountInventory, ok, refusal, TAX_CATEGORIES } from '../__tests__/mount-inventory';
import CategoryFormModal from './CategoryFormModal.vue';

afterEach(() => {
  document.body.innerHTML = '';
});

const KEY = expect.stringMatching(/^category-[0-9a-f-]{36}$/);
type Control = HTMLElement & { value?: unknown; errorText?: string; disabled?: boolean; label?: string; placeholder?: string; maxlength?: number };

async function setup(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  const m = await mountInventory(CategoryFormModal, {
    props: { open: true, category: null, ...props },
    locale,
    attach: true,
    api: () => ok(TAX_CATEGORIES),
  });
  const call = await m.live();
  await m.result(call, 'tax.category.list', TAX_CATEGORIES);
  const el = <T extends HTMLElement = Control>(id: string) => document.querySelector<T>(`[data-testid="${id}"]`);
  /** Types into an Ionic field as a person does (`ionInput` with the value). */
  async function type(id: string, value: string) {
    const field = el(id)!;
    (field as Control).value = value;
    field.dispatchEvent(new CustomEvent('ionInput', { detail: { value } }));
    await flush();
  }
  /** «Tax rate» is a Combo of @erplora/ui: what it offers on opening, as [key, label]. */
  const combo = () => m.wrapper.findAllComponents(Combo).find((c) => c.props('testid') === 'inventory-category-tax')!;
  const offers = async () => (await (combo().props('search') as (q: string) => Promise<ComboOption[]>)('')).map((o) => [o.id, o.label]);
  async function pickTax(key: string) {
    const option = (await (combo().props('search') as (q: string) => Promise<ComboOption[]>)('')).find((o) => o.id === key);
    if (!option) throw new Error(`«Tax rate» offers no ${key}`);
    combo().vm.$emit('update:modelValue', option);
    await flush();
  }
  async function submit() {
    el('inventory-category-form-submit')!.click();
    await flush();
  }
  return { ...m, el, type, combo, offers, pickTax, submit };
}

describe('CategoryFormModal', () => {
  it('«New category»: Name, Slug «optional», Tax rate with «— (default)», as its model says; Save marks a missing name', async () => {
    const s = await setup();
    expect(s.el('inventory-category-form')?.getAttribute('aria-label')).toBe('New category');
    const shown = (id: string) => [(s.el(id) as Control).label, (s.el(id) as Control).placeholder, (s.el(id) as Control).maxlength];
    expect([shown('inventory-category-name'), shown('inventory-category-slug')]).toEqual([
      ['Name', undefined, 100],
      ['Slug', 'optional', 120],
    ]);
    expect((s.el('inventory-category-tax') as Control).label).toBe('Tax rate');
    expect((await s.offers())[0]).toEqual(['', '— (default)']);
    expect(s.combo().props('modelValue')).toEqual({ id: '', label: '— (default)' });
    expect(s.el('inventory-category-form-submit')?.textContent?.trim()).toBe('Save');
    expect(await markedOnPress(s.el('inventory-category-form-submit'))).toEqual(['name']);
  });

  it('creates it with what was typed, an empty tax as none, and closes', async () => {
    const s = await setup();
    await s.type('inventory-category-name', ' Wines ');
    await s.pickTax('product.generic');
    s.net.onApi(() => ok(category({ id: 'c9', name: 'Wines' }), 201));
    await s.submit();
    const [call] = s.calls('/api/inventory/categories');
    expect(call.init.method).toBe('POST');
    // No slug typed: an empty one, which the server makes from the name.
    expect(s.body(call)).toEqual({ name: 'Wines', slug: '', tax_category_key: 'product.generic', attempt_key: KEY });
    expect(s.wrapper.emitted('update:open')).toEqual([[false]]);
  });

  it('without a tax rate sends none', async () => {
    const s = await setup();
    s.net.onApi(() => ok(category(), 201));
    await s.type('inventory-category-name', 'Drinks');
    await s.type('inventory-category-slug', 'bar');
    await s.submit();
    expect(s.body(s.calls('/api/inventory/categories')[0])).toEqual({ name: 'Drinks', slug: 'bar', attempt_key: KEY });
  });

  it('editing: «Editing category — <name>», its values, and only what changed is sent', async () => {
    const s = await setup({ category: category({ tax_category_key: 'product.generic' }) });
    expect(s.el('inventory-category-form')?.getAttribute('aria-label')).toBe('Editing category — Drinks');
    expect([(s.el('inventory-category-name') as Control).value, (s.el('inventory-category-slug') as Control).value]).toEqual(['Drinks', 'drinks']);
    expect(s.el('inventory-category-form-submit')?.textContent?.trim()).toBe('Save changes');
    expect(s.el('inventory-category-form-cancel')?.textContent?.trim()).toBe('Cancel editing');
    await s.type('inventory-category-name', 'Bar');
    await s.pickTax('');
    s.net.onApi(() => ok(category({ name: 'Bar' })));
    await s.submit();
    const [call] = s.calls('/api/inventory/categories/update');
    expect(s.body(call)).toEqual({ id: 'c1', name: 'Bar', tax_category_key: '' });
  });

  it('editing: a slug emptied by hand is not sent, so the category keeps its own', async () => {
    const s = await setup({ category: category() });
    s.net.onApi(() => ok(category()));
    await s.type('inventory-category-slug', '');
    await s.type('inventory-category-name', 'Bar');
    await s.submit();
    expect(s.body(s.calls('/api/inventory/categories/update')[0])).toEqual({ id: 'c1', name: 'Bar' });
  });

  it('a refusal stays in the dialog: its message on top and each field message under its field', async () => {
    const s = await setup();
    s.net.onApi(() => refusal(422, 'invalid_payload', 'Invalid payload', { slug: 'Use lowercase letters, digits and dashes.' }));
    await s.type('inventory-category-name', 'Wines');
    await s.type('inventory-category-slug', 'Bad Slug');
    await s.submit();
    expect((s.el('inventory-category-slug') as Control).errorText).toBe('Use lowercase letters, digits and dashes.');
    expect(s.el('inventory-category-form-error')?.textContent).toContain('Invalid payload');
    expect(s.wrapper.emitted('update:open')).toBeUndefined();
  });

  it('editing: an emptied name is marked, as the edit never takes an empty one', async () => {
    const s = await setup({ category: category() });
    await s.type('inventory-category-name', ' ');
    expect(await markedOnPress(s.el('inventory-category-form-submit'))).toEqual(['name']);
    expect((s.el('inventory-category-name') as Control).placeholder).toBeUndefined();
    expect(s.calls('/api/inventory/categories/update')).toEqual([]);
  });

  it('speaks Spanish', async () => {
    const s = await setup({ category: category() }, 'es');
    expect(s.el('inventory-category-form')?.getAttribute('aria-label')).toBe('Editando categoría — Drinks');
    expect([(s.el('inventory-category-name') as Control).label, (s.el('inventory-category-slug') as Control).label]).toEqual(['Nombre', 'Slug']);
    expect((s.el('inventory-category-slug') as Control).placeholder).toBe('opcional');
    expect((s.el('inventory-category-tax') as Control).label).toBe('Tipo de IVA / Impuesto');
    expect(s.el('inventory-category-form-cancel')?.textContent?.trim()).toBe('Cancelar edición');
  });
});

// A refused field's reason goes as soon as that field is corrected, told apart by its name (hub#3322).
describe('CategoryFormModal: fields refused with the same words', () => {
  const FIELD_OF: Record<string, string> = { name: 'inventory-category-name', slug: 'inventory-category-slug', tax_category_key: 'inventory-category-tax' };
  itTellsTheCorrectedFieldApart(Object.keys(FIELD_OF), async (locale, answer) => {
    const s = await setup({}, locale);
    await s.type('inventory-category-name', 'Wines');
    await s.type('inventory-category-slug', 'wines');
    return refusingWindow(s, answer, { fieldOf: FIELD_OF, send: s.submit });
  });
});

describe('CategoryFormModal: Android Back with unsaved changes (hub#1031, BASE-F05)', () => {
  it('editing: as opened closes; a change asks; restored as opened closes again', async () => {
    const s = await setup({ category: category() });
    const name = (s.el('inventory-category-name') as Control).value as string;
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.el('inventory-category-form'),
      change: () => s.type('inventory-category-name', 'Desserts'),
      restore: () => s.type('inventory-category-name', name),
    });
  });
});
