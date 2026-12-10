// The group's sheet (WORKBOOK «Hoja del grupo»; MODIFIER-F04, F05): «Group — {name}» with its rule, followed live,
// and two server-side tables: «Options» (Option with its allergens under its name, Supplement in the business's
// currency — «+1,00 zł» in Poland, «+1,00 €» in Spain; a dash until the business answers, never a euro by default;
// «Free» —, Default, Kitchen name and Own tax), by the till's order and sortable by name and supplement; and «Applies
// to» (each Product or category with its Type). Whoever may manage adds, edits and deletes options and applies or
// stops applying the group; an employee only reads. A warning when the group asks for more options than it has.
import { ConfirmDialog, DataTable, EmptyState } from '@erplora/ui/components';
import { clearLayout, columnHeaders, layOutBox, offeredRowActions, openRow, pressRowAction, rowCells } from '@erplora/ui/testing/data-table';
import { describe, expect, it, onTestFinished } from 'vitest';
import type { Component } from 'vue';

import type { GroupOut, LinkOut, OptionOut } from '../operations';
import type { Business } from '../../../../base/frontend/operations/business';
import { layOutPhone } from '../../../../frontend/testing/table-box';
import { business, click, EMPLOYEE, errorFrame, flush, mountModifier, page, POLISH, settle } from '../__tests__/mount-modifier';
import GroupSheet from './GroupSheet.vue';
import LinkFormModal from './LinkFormModal.vue';
import OptionFormModal from './OptionFormModal.vue';

const SAUCES: GroupOut = {
  id: 'g1',
  name: 'Sauces',
  kitchen_name: '',
  ticket_name: 'Sauces',
  min_choices: 1,
  max_choices: 2,
  allow_repeat: false,
  is_required: true,
  sort_order: 0,
  option_count: 2,
  default_count: 1,
  link_count: 2,
  created_at: '2026-10-15T10:00:00Z',
  updated_at: '2026-10-15T10:00:00Z',
};
const option = (id: string, over: Partial<OptionOut> = {}): OptionOut => ({
  id,
  group_id: 'g1',
  group_name: 'Sauces',
  name: 'Ketchup',
  kitchen_name: '',
  price_delta: 0,
  tax_category_key: null,
  tax_category_name: null,
  is_default: false,
  sort_order: 0,
  allergens: [],
  created_at: '2026-10-15T10:00:00Z',
  updated_at: '2026-10-15T10:00:00Z',
  ...over,
});
const link = (id: string, over: Partial<LinkOut> = {}): LinkOut => ({
  id,
  group_id: 'g1',
  group_name: 'Sauces',
  target_kind: 'product',
  product_id: 'p1',
  product_name: 'Burger',
  product_sku: 'BUR-01',
  category_id: null,
  category_name: null,
  created_at: '2026-10-15T10:00:00Z',
  ...over,
});
const OPTIONS = [
  option('o1', { is_default: true }),
  option('o2', { name: 'Cheese', kitchen_name: '+CHEESE', price_delta: 100 }),
  option('o3', { name: 'Soda', price_delta: 250, tax_category_key: 'product.generic', tax_category_name: 'Product — generic' }),
];
const LINKS = [
  link('l1'),
  link('l2', { target_kind: 'category', product_id: null, product_name: null, product_sku: null, category_id: 'c1', category_name: 'Mains' }),
];

/** The box the sheet gives its tables on a tablet or a desk: Ionic's 600 px sheet, its padding and the table's border. */
const SHEET_BOX_PX = 566;

async function setup(options: { locale?: 'en' | 'es'; session?: typeof EMPLOYEE; group?: GroupOut } = {}) {
  const m = await mountModifier(GroupSheet, { props: { open: true, group: options.group ?? SAUCES }, locale: options.locale, session: options.session });
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await m.live();
  await settle();
  const text = (testid: string) => m.inDoc(testid)?.textContent?.replace(/\s+/g, ' ').trim() ?? null;
  const table = (testid: string) =>
    m.wrapper.findAllComponents(DataTable as unknown as Component).find((each) => (each.props() as { testid?: string }).testid === testid)!;
  const prop = <T = unknown>(testid: string, name: string) => (table(testid).props() as Record<string, unknown>)[name] as T;
  const cells = (id: string) => rowCells(m.wrapper, id);
  return { ...m, text, table, prop, cells };
}

async function filled(options: Parameters<typeof setup>[0] & { owner?: Business | null; rows?: OptionOut[] } = {}) {
  const s = await setup(options);
  if (options.owner !== null) await s.result('base.business.get', options.owner ?? business());
  await s.result('modifier.group.get', options.group ?? SAUCES);
  const rows = options.rows ?? OPTIONS;
  await s.result('modifier.option.list', page(rows, rows.length));
  await s.result('modifier.link.list', page(LINKS, 2));
  await settle();
  return s;
}

describe('GroupSheet', () => {
  it('follows the group, its options by the till\'s order and what it applies to, a page at a time', async () => {
    const s = await setup();
    expect(s.params('modifier.group.get')).toEqual([{ id: 'g1' }]);
    expect(s.params('modifier.option.list')).toEqual([{ group_id: 'g1', sort: 'sort_order', limit: 50, offset: 0 }]);
    expect(s.params('modifier.link.list')).toEqual([{ group_id: 'g1', limit: 50, offset: 0 }]);
    expect([s.prop('modifier-sheet-options', 'loading'), s.prop('modifier-sheet-links', 'loading')]).toEqual([true, true]);
  });

  it('pages each table on the server, and sorts the options by name or supplement', async () => {
    const s = await filled();
    await s.result('modifier.option.list', page(OPTIONS, 120), {}, 2);
    expect([s.prop('modifier-sheet-options', 'serverSide'), s.prop('modifier-sheet-options', 'total')]).toEqual([true, 120]);
    const sortable = s.prop<Array<{ key: string; sortable?: boolean }>>('modifier-sheet-options', 'columns').filter((c) => c.sortable).map((c) => c.key);
    expect(sortable).toEqual(['name', 'price_delta']);
    s.table('modifier-sheet-options').vm.$emit('sortChange', { sort: 'price_delta', dir: 'desc' });
    s.table('modifier-sheet-links').vm.$emit('pageChange', 1);
    await flush();
    expect(s.params('modifier.option.list')).toEqual([{ group_id: 'g1', sort: '-price_delta', limit: 50, offset: 0 }]);
    expect(s.params('modifier.link.list')).toEqual([{ group_id: 'g1', limit: 50, offset: 50 }]);
    expect(s.prop<Array<{ sortable?: boolean }>>('modifier-sheet-links', 'columns').some((c) => c.sortable)).toBe(false);
  });

  it('a supplement of four figures groups its thousands, in both languages', async () => {
    const dear = page([option('o2', { name: 'Cheese', price_delta: 123456 }), option('o3', { name: 'Soda', price_delta: -123456 })]);
    for (const [locale, plus, minus] of [['es', '+1.234,56 €', '-1.234,56 €'], ['en', '+€1,234.56', '-€1,234.56']] as const) {
      const s = await setup({ locale });
      await s.result('base.business.get', business());
      await s.result('modifier.group.get', SAUCES);
      await s.result('modifier.option.list', dear);
      await s.result('modifier.link.list', page(LINKS));
      await settle();
      expect([s.cells('o2')[1], s.cells('o3')[1]]).toEqual([plus, minus]);
      s.wrapper.unmount();
    }
  });

  it('says the group and its rule, each option with its supplement, and each target with its type', async () => {
    const s = await filled();
    expect(s.text('modifier-sheet-title')).toBe('Group — Sauces');
    expect(s.text('modifier-sheet-rule')).toBe('Required (min. 1) · max. 2');
    expect([s.prop('modifier-sheet-options', 'title'), s.prop('modifier-sheet-links', 'title')]).toEqual(['Options', 'Applies to']);
    expect(s.prop<Array<{ label: string }>>('modifier-sheet-options', 'columns').map((c) => c.label)).toEqual([
      'Option',
      'Supplement',
      'Default',
      'Kitchen name',
      'Own tax',
    ]);
    expect(s.cells('o1')).toEqual(['Ketchup', 'Free', 'By default', '', '']);
    expect(s.cells('o2')).toEqual(['Cheese', '+€1.00', '', '+CHEESE', '']);
    expect(s.cells('o3')[4]).toBe('Product — generic');
    expect(s.prop<Array<{ label: string }>>('modifier-sheet-links', 'columns').map((c) => c.label)).toEqual(['Product or category', 'Type']);
    expect(s.cells('l1')).toEqual(['Burger (BUR-01)', 'Product']);
    expect(s.cells('l2')).toEqual(['Mains', 'Category']);
    expect(s.inDoc('modifier-sheet-short')).toBeNull();
  });

  it('on a phone, each option with its supplement and each target; the rest waits under the row', async () => {
    layOutPhone();
    const s = await filled();
    expect(columnHeaders(s.table('modifier-sheet-options'))).toEqual(['Option', 'Supplement']);
    expect(await openRow(s.table('modifier-sheet-options'), 'o2')).toMatchObject({ 'Kitchen name': '+CHEESE' });
    expect(columnHeaders(s.table('modifier-sheet-links'))).toEqual(['Product or category', 'Type']);
  });

  it('in the sheet of a tablet or a desk, whether it comes by default too', async () => {
    layOutBox(SHEET_BOX_PX, 1280);
    onTestFinished(clearLayout);
    const s = await filled();
    expect(columnHeaders(s.table('modifier-sheet-options')).slice(0, 3)).toEqual(['Option', 'Supplement', 'Default']);
  });

  it('each supplement in the business’s currency: in Poland in złoty, never a euro', async () => {
    const s = await filled({ owner: business(POLISH), locale: 'es' });
    expect([s.cells('o1')[1], s.cells('o2')[1], s.cells('o3')[1]]).toEqual(['Gratis', '+1,00 zł', '+2,50 zł']);
  });

  it('until the business answers a supplement is only a dash, never a euro by default', async () => {
    const s = await filled({ owner: null });
    expect(s.cells('o2')[1]).toBe('—');
  });

  it('a newer version of the group is painted when it comes', async () => {
    const s = await filled();
    await s.result('modifier.group.get', { ...SAUCES, name: 'Salsas', max_choices: 0 }, {}, 2);
    expect(s.text('modifier-sheet-title')).toBe('Group — Salsas');
    expect(s.text('modifier-sheet-rule')).toBe('Required (min. 1)');
  });

  it('warns when the group asks for more options than it has and they cannot repeat', async () => {
    const s = await setup({ group: { ...SAUCES, min_choices: 2 } });
    await s.result('modifier.group.get', { ...SAUCES, min_choices: 2 });
    await s.result('modifier.option.list', page([OPTIONS[0]], 1));
    await settle();
    expect(s.text('modifier-sheet-short')).toBe('It asks for at least 2 but has 1 option that cannot repeat: the till could not complete it.');
  });

  // One option is said in the singular and several in the plural, never «option(s)».
  it.each([
    { locale: 'en' as const, options: 2, said: 'It asks for at least 3 but has 2 options that cannot repeat: the till could not complete it.' },
    { locale: 'es' as const, options: 1, said: 'Pide al menos 3 pero tiene 1 opción que no se repite: el TPV no podría completarlo.' },
    { locale: 'es' as const, options: 2, said: 'Pide al menos 3 pero tiene 2 opciones que no se repiten: el TPV no podría completarlo.' },
  ])('the warning with $options option ($locale)', async ({ locale, options, said }) => {
    const s = await setup({ locale, group: { ...SAUCES, min_choices: 3 } });
    await s.result('modifier.group.get', { ...SAUCES, min_choices: 3 });
    await s.result('modifier.option.list', page(OPTIONS.slice(0, options), options));
    await settle();
    expect(s.text('modifier-sheet-short')).toBe(said);
  });

  it('empty tables say so', async () => {
    const s = await setup();
    await s.result('modifier.group.get', SAUCES);
    await s.result('modifier.option.list', page([], 0));
    await s.result('modifier.link.list', page([], 0));
    await settle();
    expect(s.wrapper.findAllComponents(EmptyState).map((empty) => empty.props('heading'))).toEqual([
      'This group has no options yet.',
      'This group does not apply to anything yet: it will not show in the till.',
    ]);
  });

  it('a table that could not load says so, and why', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId('modifier.option.list'), 'boom'));
    await flush();
    await settle();
    const box = s.table('modifier-sheet-options').find('.data-table__error');
    expect(box.text().startsWith('The options could not be loaded.')).toBe(true);
    expect(box.find('.data-table__error-reason').text()).toBe('msg boom');
  });

  it('adds and edits an option in its form', async () => {
    const s = await filled();
    const form = () => s.wrapper.findComponent(OptionFormModal);
    expect(s.prop('modifier-sheet-options', 'addable')).toBe(true);
    s.table('modifier-sheet-options').vm.$emit('add');
    await flush();
    expect([form().props('open'), form().props('option'), form().props('group')]).toEqual([true, null, SAUCES]);
    form().vm.$emit('update:open', false);
    expect(offeredRowActions(s.wrapper, 'o2')).toEqual(['edit', 'delete']);
    await pressRowAction(s.wrapper, 'o2', 'edit');
    await flush();
    expect([form().props('open'), form().props('option')]).toEqual([true, OPTIONS[1]]);
  });

  it('deletes an option after its confirmation', async () => {
    const s = await filled();
    await pressRowAction(s.wrapper, 'o2', 'delete');
    await flush();
    const dialog = s.wrapper.findAllComponents(ConfirmDialog).find((d) => d.props('testid') === 'modifier-sheet-option-delete')!;
    expect([dialog.props('title'), dialog.props('message'), dialog.props('confirmLabel')]).toEqual([
      'Delete option',
      'Cheese — it is no longer offered in the till. What was already ordered keeps it.',
      'Delete',
    ]);
    s.answer(200, { id: 'o2' });
    dialog.vm.$emit('confirm');
    await flush();
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/modifier/options/delete', query: {}, body: { id: 'o2' } }]);
  });

  it('applies the group in its form and stops applying it after its confirmation', async () => {
    const s = await filled();
    expect(s.prop<{ add: string }>('modifier-sheet-links', 'labels').add).toBe('Add product or category');
    s.table('modifier-sheet-links').vm.$emit('add');
    await flush();
    expect(s.wrapper.findComponent(LinkFormModal).props('open')).toBe(true);
    expect(offeredRowActions(s.wrapper, 'l1')).toEqual(['detach']);
    await pressRowAction(s.wrapper, 'l1', 'detach');
    await flush();
    const dialog = s.wrapper.findAllComponents(ConfirmDialog).find((d) => d.props('testid') === 'modifier-sheet-link-detach')!;
    expect([dialog.props('title'), dialog.props('message'), dialog.props('confirmLabel')]).toEqual([
      'Stop applying',
      '“Sauces” will no longer be asked for Burger (BUR-01).',
      'Stop applying',
    ]);
    s.answer(200, { id: 'l1' });
    dialog.vm.$emit('confirm');
    await flush();
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/modifier/links/detach', query: {}, body: { id: 'l1' } }]);
  });

  it('each action is its icon, named for its row', async () => {
    const s = await filled();
    expect(s.find('modifier-sheet-options-row-o2-edit').attributes('aria-label')).toBe('Edit: Cheese');
    expect(s.find('modifier-sheet-links-row-l1-detach').attributes('aria-label')).toBe('Stop applying: Burger (BUR-01)');
    const icons = [...s.prop<Array<{ icon?: string }>>('modifier-sheet-options', 'actions'), ...s.prop<Array<{ icon?: string }>>('modifier-sheet-links', 'actions')];
    expect(icons.every((action) => Boolean(action.icon))).toBe(true);
  });

  it('an employee only reads', async () => {
    const s = await filled({ session: EMPLOYEE });
    expect([
      s.prop('modifier-sheet-options', 'addable'),
      s.prop('modifier-sheet-options', 'actions'),
      s.prop('modifier-sheet-links', 'addable'),
      s.prop('modifier-sheet-links', 'actions'),
    ]).toEqual([false, [], false, []]);
    expect(s.cells('o1')[0]).toBe('Ketchup');
  });

  it('closes, and says so once Ionic has dismissed it', async () => {
    const s = await filled();
    await click(s.inDoc('modifier-sheet-close'));
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
    await settle();
    expect(s.wrapper.emitted('closed')).toHaveLength(1);
  });

  it('a group deleted elsewhere closes its sheet', async () => {
    const s = await filled();
    s.net.lastStream().push(errorFrame(s.subId('modifier.group.get'), 'not_found'));
    await flush();
    await settle();
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('a group deleted elsewhere closes its open dialog first, then the sheet', async () => {
    // A dialog still presented when the sheet is unmounted would stay on screen over the page.
    const s = await filled();
    s.table('modifier-sheet-options').vm.$emit('add');
    await flush();
    const form = s.wrapper.findComponent(OptionFormModal);
    expect(form.props('open')).toBe(true);
    let dialogOpenWhenTheSheetCloses: boolean | null = null;
    await s.wrapper.setProps({
      'onUpdate:open': (open: boolean) => {
        dialogOpenWhenTheSheetCloses = form.props('open') as boolean;
        void s.wrapper.setProps({ open });
      },
    });
    s.net.lastStream().push(errorFrame(s.subId('modifier.group.get'), 'not_found'));
    await flush();
    await settle();
    expect([form.props('open'), s.wrapper.emitted('update:open')?.at(-1), dialogOpenWhenTheSheetCloses]).toEqual([false, [false], false]);
  });

  it('speaks Spanish', async () => {
    const s = await filled({ locale: 'es' });
    expect(s.text('modifier-sheet-title')).toBe('Grupo — Sauces');
    expect(s.text('modifier-sheet-rule')).toBe('Obligatorio (mín. 1) · máx. 2');
    expect(s.prop<Array<{ label: string }>>('modifier-sheet-options', 'columns').map((c) => c.label)).toEqual([
      'Opción',
      'Suplemento',
      'Por defecto',
      'Nombre en cocina',
      'Impuesto propio',
    ]);
    expect(s.cells('o1').slice(0, 3)).toEqual(['Ketchup', 'Gratis', 'Por defecto']);
    expect(s.cells('l2')).toEqual(['Mains', 'Categoría']);
  });
});

// MODIFIER-F11: each option with allergens says them under its name, «Allergens: Milk», in the order of the list; one
// without them has no such row. Whoever can only view reads them too.
describe('GroupSheet: the allergens of each option', () => {
  const ROWS = [option('o1'), option('o2', { name: 'Cheese', kitchen_name: '+CHEESE', allergens: ['milk', 'gluten'] })];

  it('says them under the option’s name, in the list’s order; an option without them has no such row', async () => {
    const s = await filled({ rows: ROWS });
    expect(s.text('modifier-sheet-options-allergens-o2')).toBe('Allergens: Gluten, Milk');
    const name = s.find('modifier-sheet-options-row-o2-name');
    expect(name.exists()).toBe(true);
    expect(name.element.compareDocumentPosition(s.inDoc('modifier-sheet-options-allergens-o2')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(s.inDoc('modifier-sheet-options-allergens-o1')).toBeNull();
    expect(s.cells('o1')[0]).toBe('Ketchup');
  });

  it('an employee reads them too', async () => {
    const s = await filled({ session: EMPLOYEE, rows: ROWS });
    expect(s.text('modifier-sheet-options-allergens-o2')).toBe('Allergens: Gluten, Milk');
  });

  it('speaks Spanish', async () => {
    const s = await filled({ locale: 'es', rows: ROWS });
    expect(s.text('modifier-sheet-options-allergens-o2')).toBe('Alérgenos: Gluten, Leche');
  });
});
