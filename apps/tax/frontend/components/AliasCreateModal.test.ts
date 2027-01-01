// TAX-F14 (teach a category alias by hand): the «+» of Aliases opens this dialog — the Alias (the
// outside text), the Category CHOSEN among all the business's in a Combo searching the server (never a
// typed key: a wrong key would put the wrong VAT on an import) and the Origin, «Learned» to begin with; «Add». A
// repeated alias (409) is said under Alias; the dialog closes when the server saved it.
import { Combo, type ComboOption } from '@erplora/ui/components';
import { afterEach, describe, expect, it } from 'vitest';

import { leaveOf } from '../../../../base/frontend/__tests__/leaving-window';
import { markedOnPress } from '../../../../base/frontend/__tests__/missing';
import { formsOfTheScreens } from '../../../../base/frontend/__tests__/operation-forms';
import { itTellsTheCorrectedFieldApart } from '../../../../base/frontend/__tests__/same-words-refusal';
import type { CategoryRowOut } from '../operations/categories';
import { click, ionValue, mountTax, settle } from '../__tests__/mount-tax';
import AliasCreateModal from './AliasCreateModal.vue';

type Control = HTMLElement & { label?: string; value?: unknown; placeholder?: string; fill?: string; errorText?: string; disabled?: boolean };

const category = (key: string, display: string): CategoryRowOut => ({
  id: key,
  key,
  name: display,
  description: '',
  display_name: display,
  display_description: '',
  is_system: true,
  is_active: true,
  rate_pct: '10.00',
  operation_class: 'subject',
  rate_label: '10%',
});
const CATEGORIES = [category('restaurant.food', 'Restauración — comida'), category('product.generic', 'Producto — general')];
const CATEGORY_PAGE = { rows: CATEGORIES, total: 2, limit: 50, offset: 0 };

async function setup(locale: 'en' | 'es' = 'en') {
  const m = await mountTax(AliasCreateModal, { props: { open: true }, locale, path: '/tax/aliases' });
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await settle();
  const field = (name: string) => m.inDoc(`tax-alias-form-${name}`) as Control;
  const add = () => m.inDoc('tax-alias-form-submit') as Control;
  const options = (name: string) =>
    [...field(name).querySelectorAll('ion-select-option')].map((o) => [(o as Control).value, o.textContent?.trim()]);
  const combo = () => m.wrapper.findComponent(Combo);
  /** The category options the server answers for `text` (the Combo's own search). */
  async function categories(text: string) {
    m.answer(200, CATEGORY_PAGE);
    return (combo().props('search') as (q: string) => Promise<ComboOption[]>)(text);
  }
  /** Chooses a category, as the Combo does when the person picks an option. */
  async function chooseCategory(value: string) {
    combo().vm.$emit('update:modelValue', { id: value, label: value });
    await settle();
  }
  return { ...m, field, add, options, combo, categories, chooseCategory };
}

describe('AliasCreateModal (TAX-F14)', () => {
  it('asks for the Alias, the Category among the business’s, and the Origin («Learned» first)', async () => {
    const s = await setup();
    expect(s.inDoc('tax-alias-form')?.getAttribute('aria-label')).toBe('New category alias');
    expect([s.field('alias').label, s.field('alias').placeholder, s.field('alias').fill]).toEqual(['Alias', 'food', 'outline']);
    expect([s.field('category').tagName, s.field('category').label, s.field('category').placeholder]).toEqual([
      'ION-INPUT',
      'Category',
      'Choose a category',
    ]);
    expect(s.params('tax.category.list')).toEqual([]);
    expect(await s.categories('comida')).toEqual([
      { id: 'restaurant.food', label: 'Restauración — comida', hint: 'restaurant.food' },
      { id: 'product.generic', label: 'Producto — general', hint: 'product.generic' },
    ]);
    expect(s.sent()).toEqual([
      { method: 'GET', path: '/api/tax/categories', query: { search: 'comida', sort: 'display_name', dir: 'asc', limit: '50' }, body: undefined },
    ]);
    expect([s.field('source').value, s.options('source')]).toEqual([
      'learned',
      [
        ['learned', 'Learned'],
        ['shipped', 'Shipped'],
      ],
    ]);
  });

  it('waits for an alias and a category, then sends tax.alias.create and closes', async () => {
    const s = await setup();
    s.answer(201, { id: 'a1' });
    expect(await markedOnPress(s.add())).toEqual(['alias', 'tax_category_key']);
    await ionValue(s.field('alias'), ' Comida ', 'ionInput');
    await s.chooseCategory('restaurant.food');
    expect(s.add().disabled).toBe(false);
    await click(s.add());
    expect(s.sent()).toEqual([
      { method: 'POST', path: '/api/tax/aliases', query: {}, body: { alias: 'Comida', tax_category_key: 'restaurant.food', source: 'learned' } },
    ]);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
    // Ionic paints the window while it leaves: it closes with what was typed, never emptied (hub#4973).
    const leave = leaveOf('tax-alias-form');
    expect(leave?.leaving.fields).toContain('tax-alias-form-alias Alias=Comida');
    expect(leave?.leaving).toEqual(leave?.pressed);
    await s.wrapper.setProps({ open: true });
    await settle();
    expect([s.field('alias').value, s.combo().props('modelValue')]).toEqual(['', null]);
  });

  it('a repeated alias (409) is said under Alias and the dialog stays open', async () => {
    const s = await setup();
    s.answer(409, { error: { code: 'tax.alias_exists', message: 'That alias already exists.', fields: { alias: 'That alias already exists.' } } });
    await ionValue(s.field('alias'), 'comida', 'ionInput');
    await s.chooseCategory('restaurant.food');
    await ionValue(s.field('source'), 'shipped');
    await click(s.add());
    expect((s.sent()[0].body as { source: string }).source).toBe('shipped');
    expect(s.field('alias').errorText).toBe('That alias already exists.');
    expect(s.field('alias').classList.contains('ion-invalid')).toBe(true);
    expect(s.wrapper.emitted('update:open')).toBeUndefined();
  });

  it('speaks Spanish', async () => {
    const s = await setup('es');
    expect(s.inDoc('tax-alias-form')?.getAttribute('aria-label')).toBe('Nuevo alias de categoría');
    expect([s.field('alias').placeholder, s.field('category').label, s.field('source').label]).toEqual(['comida', 'Categoría', 'Origen']);
    expect(s.options('source').map(([, label]) => label)).toEqual(['Aprendido', 'De fábrica']);
    expect(s.add().textContent?.trim()).toBe('Añadir');
  });
});

describe('AliasCreateModal: Android Back with unsaved changes (hub#1020, BASE-F05)', () => {
  it('as opened closes; a change asks; restored as opened closes again', async () => {
    const s = await setup();
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('tax-alias-form'),
      change: () => ionValue(s.field('alias'), 'comida', 'ionInput'),
      restore: () => ionValue(s.field('alias'), '', 'ionInput'),
    });
  });
});

describe('AliasCreateModal: fields refused with the same words (hub#888)', () => {
  // Alias, the Category (the picker) and Origin each paint a refusal under their own key.
  const FIELD_OF: Record<string, string> = { tax_category_key: 'category' };
  itTellsTheCorrectedFieldApart(['alias', 'tax_category_key', 'source'], async (locale, refusal) => {
    const s = await setup(locale);
    await ionValue(s.field('alias'), 'comida', 'ionInput');
    await s.chooseCategory('restaurant.food');
    s.answer(422, refusal);
    return { field: (key) => s.field(FIELD_OF[key] ?? key), send: () => click(s.add()), settle };
  });
});

describe('AliasCreateModal: its fields are the ones the server describes', () => {
  afterEach(() => formsOfTheScreens());

  it('offers the origins the server names, in its order, starting on its default', async () => {
    formsOfTheScreens({
      'tax.alias.create': (form) => ({
        ...form,
        fields: form.fields.map((field) =>
          field.name === 'source'
            ? { ...field, default: 'shipped', options: [{ value: 'shipped', label: 'Factory' }, { value: 'learned', label: 'Taught' }] }
            : field,
        ),
      }),
    });
    const s = await setup();
    expect([s.field('source').value, s.options('source')]).toEqual([
      'shipped',
      [
        ['shipped', 'Factory'],
        ['learned', 'Taught'],
      ],
    ]);
  });

  it('paints a field the server adds and sends it', async () => {
    formsOfTheScreens({
      'tax.alias.create': (form) => ({ ...form, fields: [...form.fields, { ...form.fields[0], name: 'note', label: 'Note', required: false }] }),
    });
    const s = await setup();
    s.answer(201, { id: 'a1' });
    await ionValue(s.field('alias'), 'comida', 'ionInput');
    await s.chooseCategory('restaurant.food');
    await ionValue(s.field('note'), ' from the supplier ', 'ionInput');
    await click(s.add());
    expect(s.sent().map(({ body }) => body)).toEqual([
      { alias: 'comida', tax_category_key: 'restaurant.food', source: 'learned', note: 'from the supplier' },
    ]);
  });
});
