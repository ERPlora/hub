// The group form's «Applies to» (MODIFIER-F05): «Categories» and «Products», Inventory's live ones read once from
// `modifier.link.catalog` as the form opens, several marked in each. What the group already carries comes marked and is
// said once (`loaded`); while the catalog is read both lists wait, and a failed read says so under them.
import { describe, expect, it } from 'vitest';

import type { Answers } from '../../../../base/frontend/__tests__/mount-in-shell';
import { ionValue, mountModifier, settle } from '../__tests__/mount-modifier';
import { CATALOG, FREE } from '../__tests__/link-catalog';
import GroupAppliesToFields from './GroupAppliesToFields.vue';

type Select = HTMLElement & { label?: string; value?: unknown; multiple?: boolean; interface?: string; fill?: string; disabled?: boolean };

const NONE = { category_ids: [], product_ids: [] };

async function setup(groupId: string | null = 'g1', answers: Answers = { '/api/modifier/links/catalog': [200, CATALOG] }, locale: 'en' | 'es' = 'en') {
  const m = await mountModifier(GroupAppliesToFields, { props: { groupId, modelValue: NONE }, answers, locale });
  await m.wrapper.setProps({ 'onUpdate:modelValue': (modelValue: unknown) => m.wrapper.setProps({ modelValue }) });
  await settle();
  const select = (name: 'categories' | 'products') => m.inDoc(`modifier-group-form-${name}`) as Select;
  const options = (name: 'categories' | 'products') =>
    m.wrapper.findAll(`[data-testid="modifier-group-form-${name}"] ion-select-option`).map((option) => [(option.element as Select).value, option.text()]);
  return { ...m, select, options };
}

describe('GroupAppliesToFields: the catalog of the group', () => {
  it('reads the group’s catalog once and offers every category and product, by name, in two multiple selects', async () => {
    const s = await setup();
    expect(s.sent()).toEqual([{ method: 'GET', path: '/api/modifier/links/catalog', query: { group_id: 'g1' }, body: undefined }]);
    expect(s.find('modifier-group-form-applies').text()).toContain('Applies to');
    expect(s.options('categories')).toEqual([
      ['c1', 'Burgers'],
      ['c2', 'Starters'],
    ]);
    // Two products may share a name, never a SKU: each says it, as Inventory's list does; a category, its name.
    expect(s.options('products')).toEqual([
      ['p1', 'Fries (FRI-01)'],
      ['p2', 'Nuggets (NUG-01)'],
    ]);
    for (const name of ['categories', 'products'] as const) {
      const select = s.select(name);
      expect([select.multiple, select.interface, select.fill, select.getAttribute('mode'), select.disabled]).toEqual([true, 'popover', 'outline', 'md', false]);
    }
    expect([s.select('categories').label, s.select('products').label]).toEqual(['Categories', 'Products']);
  });

  it('marks what the group carries and says it once', async () => {
    const s = await setup();
    const marked = { category_ids: ['c1'], product_ids: ['p2'] };
    expect(s.wrapper.emitted('loaded')).toEqual([[marked]]);
    expect(s.wrapper.emitted('update:modelValue')).toEqual([[marked]]);
    expect([s.select('categories').value, s.select('products').value]).toEqual([['c1'], ['p2']]);
  });

  it('a new group reads the catalog for no group: nothing comes marked', async () => {
    const s = await setup(null, { '/api/modifier/links/catalog': [200, FREE] });
    expect(s.sent()[0].query).toEqual({});
    expect(s.wrapper.emitted('loaded')).toEqual([[NONE]]);
  });

  it('what the person marks goes up, each list on its own', async () => {
    const s = await setup();
    await ionValue(s.select('products'), ['p1', 'p2']);
    expect(s.wrapper.emitted('update:modelValue')?.at(-1)).toEqual([{ category_ids: ['c1'], product_ids: ['p1', 'p2'] }]);
    await ionValue(s.select('categories'), []);
    expect(s.wrapper.emitted('update:modelValue')?.at(-1)).toEqual([{ category_ids: [], product_ids: ['p1', 'p2'] }]);
  });
});

describe('GroupAppliesToFields: waiting and failing', () => {
  it('both lists wait while the catalog is read', async () => {
    let send: (response: Response) => void = () => undefined;
    const slow = () => new Promise<Response>((resolve) => (send = resolve));
    const s = await setup('g1', { '/api/modifier/links/catalog': slow });
    expect([s.select('categories').disabled, s.select('products').disabled]).toEqual([true, true]);
    expect(s.find('modifier-group-form-applies').attributes('aria-busy')).toBe('true');
    send(Response.json(CATALOG));
    await settle();
    expect([s.select('categories').disabled, s.select('products').disabled]).toEqual([false, false]);
    expect(s.find('modifier-group-form-applies').attributes('aria-busy')).toBe('false');
  });

  it('a failed read says so under the lists, marks nothing and says nothing loaded', async () => {
    const s = await setup('g1', { '/api/modifier/links/catalog': [500, { error: { code: 'internal_error', message: 'Internal error' } }] }, 'es');
    expect(s.find('modifier-group-form-applies-error').text()).toContain('No se pudo cargar a qué se aplica.');
    expect(s.wrapper.emitted('loaded')).toBeUndefined();
    expect([s.select('categories').disabled, s.select('products').disabled]).toEqual([true, true]);
  });

  it('speaks Spanish', async () => {
    const s = await setup('g1', undefined, 'es');
    expect(s.find('modifier-group-form-applies').text()).toContain('Se aplica a');
    expect([s.select('categories').label, s.select('products').label]).toEqual(['Categorías', 'Productos']);
  });
});
