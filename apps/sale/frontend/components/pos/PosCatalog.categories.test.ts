// A change of category in the till's strip (SALE-F01 step 1) answers at once. With every article already on the
// device, a category filters them there: it asks the server nothing (a new query reopens the tab's live stream, and
// the server runs every query of the screen again) and paints no tile again. The tiles of the other categories, the
// menus and the services of «All» stay mounted, hidden, and show again as they were. Only a catalogue bigger than the
// windows open asks a category's own articles.
import { describe, expect, it } from 'vitest';

import { click, mountSale } from '../../__tests__/mount-sale';
import { category, page, product, service } from './__tests__/fixtures';
import { tilesOf, tilesOnScreen } from './__tests__/on-screen';
import { countTilePaints } from './__tests__/paints';
import CategoryStrip from './CategoryStrip.vue';
import PosCatalog from './PosCatalog.vue';

const PRODUCTS = 'inventory.product.list';
const SERVICES = 'service.service.list_for_sale';
const MENUS = 'combo.combo.for_sale';
const CATEGORIES = 'inventory.category.list';
const GRID = { is_active: true, include_sold_out: true, sort: 'name' };
const MENU = { id: 'm1', name: 'Menu of the day', kitchen_name: '', price: 1350, supply_kind: 'service' as const, sort_order: 0, groups: [] };

const COFFEE = product({ id: 'p1', name: 'Coffee', category_ids: ['drinks'] });
const SOUP = product({ id: 'p2', name: 'Soup', category_ids: ['food'] });
const TEA = product({ id: 'p3', name: 'Tea', category_ids: ['drinks'] });

async function setup(props: Record<string, unknown> = {}) {
  const m = await mountSale(PosCatalog, { props: { showProducts: true, ...props } });
  await m.live();
  await m.result(CATEGORIES, page([category({ id: 'drinks', name: 'Drinks' }), category({ id: 'food', name: 'Food' })]));
  const tiles = () => tilesOf(m.wrapper);
  const shown = () => tilesOnScreen(m.wrapper);
  async function choose(chip: string): Promise<void> {
    m.wrapper.findComponent(CategoryStrip).vm.$emit('update:modelValue', chip);
    await m.reopen();
  }
  return { ...m, tiles, shown, choose };
}

/** The tiles of `before` that `after` no longer holds as the very same element: unmounted, or painted again. */
function paintedAgain(before: Map<string, Element>, after: Map<string, Element>): string[] {
  return [...before].filter(([id, el]) => after.get(id) !== el).map(([id]) => id);
}

describe('PosCatalog: a category of a catalogue that is all on the device', () => {
  it('filters the articles already here: it asks nothing and does not reopen the stream', async () => {
    const s = await setup();
    await s.result(PRODUCTS, page([COFFEE, SOUP, TEA]), { sort: 'name' });
    const streams = s.net.streams.length;
    await s.choose('drinks');
    expect(s.params(PRODUCTS).filter((p) => p.sort === 'name')).toEqual([{ ...GRID, limit: 100, offset: 0 }]);
    expect(s.net.streams.length).toBe(streams);
    expect(s.shown()).toEqual(['pos-product-p1', 'pos-product-p3', 'pos-open-price-tile']);
  });

  it('paints no tile again, going to a category and back to «All»', async () => {
    const paints = countTilePaints();
    const s = await setup();
    await s.result(PRODUCTS, page([COFFEE, SOUP, TEA]), { sort: 'name' });
    const before = s.tiles();
    const painted = new Map(paints);
    await s.choose('food');
    expect(s.shown()).toEqual(['pos-product-p2', 'pos-open-price-tile']);
    expect(paintedAgain(before, s.tiles())).toEqual([]);
    await s.choose('');
    expect(s.shown()).toEqual(['pos-product-p1', 'pos-product-p2', 'pos-product-p3', 'pos-open-price-tile']);
    expect(paintedAgain(before, s.tiles())).toEqual([]);
    // Not even their render runs: a tile only shows or hides.
    expect(paints).toEqual(painted);
  });

  it('the menus and the services of «All» stay painted while a category is in use, and nothing is asked again', async () => {
    const s = await setup({ showCombos: true, showServices: true });
    await s.result(MENUS, page([MENU]));
    await s.result(SERVICES, page([service({ id: 'sv1' })]));
    await s.result(PRODUCTS, page([COFFEE, SOUP]), { sort: 'name' });
    const before = s.tiles();
    const streams = s.net.streams.length;
    await s.choose('drinks');
    expect(s.shown()).toEqual(['pos-product-p1', 'pos-open-price-tile']);
    await s.choose('');
    expect(s.shown()).toEqual(['pos-menu-m1', 'pos-service-sv1', 'pos-product-p1', 'pos-product-p2', 'pos-open-price-tile']);
    expect(paintedAgain(before, s.tiles())).toEqual([]);
    expect(s.net.streams.length).toBe(streams);
  });

  it('«Services» and back to «All» paint no tile again', async () => {
    const s = await setup({ showServices: true });
    await s.result(SERVICES, page([service({ id: 'sv1' })]));
    await s.result(PRODUCTS, page([COFFEE]), { sort: 'name' });
    const before = s.tiles();
    await s.choose('services');
    expect(s.shown()).toEqual(['pos-service-sv1']);
    await s.choose('');
    expect(s.shown()).toEqual(['pos-service-sv1', 'pos-product-p1', 'pos-open-price-tile']);
    expect(paintedAgain(before, s.tiles())).toEqual([]);
  });

  it('a category with none of them says «No products.», with the open price', async () => {
    const s = await setup();
    await s.result(PRODUCTS, page([COFFEE]), { sort: 'name' });
    await s.choose('food');
    expect(s.shown()).toEqual(['pos-open-price-tile']);
    expect(s.find('pos-grid-empty').text()).toBe('No products.');
    await s.choose('');
    expect(s.find('pos-grid-empty').exists()).toBe(false);
  });

  it('a tile picked in a category is handed up', async () => {
    const s = await setup();
    await s.result(PRODUCTS, page([COFFEE, SOUP]), { sort: 'name' });
    await s.choose('food');
    await click(s.find('pos-product-p2').element);
    expect(s.wrapper.emitted('add')).toEqual([[SOUP]]);
  });
});

describe('PosCatalog: a category of a catalogue bigger than the windows open', () => {
  it('asks its own articles, and «All» goes back to the articles already here', async () => {
    const s = await setup();
    await s.result(PRODUCTS, page([COFFEE], 250), { sort: 'name' });
    await s.choose('food');
    expect(s.params(PRODUCTS).filter((p) => p.sort === 'name')).toEqual(
      expect.arrayContaining([{ ...GRID, category_id: 'food', limit: 100, offset: 0 }]),
    );
    await s.result(PRODUCTS, page([SOUP], 1), { category_id: 'food' });
    expect(s.shown()).toEqual(['pos-product-p2', 'pos-open-price-tile']);
    await s.choose('');
    expect(s.shown()).toEqual(['pos-product-p1', 'pos-open-price-tile']);
  });

  it('once «Load more» brought every article, a category filters them on the device', async () => {
    const s = await setup();
    await s.result(PRODUCTS, page([COFFEE], 101), { sort: 'name' });
    await click(s.find('pos-grid-more').element);
    await s.reopen();
    await s.result(PRODUCTS, page([SOUP], 101), { sort: 'name', offset: 100 });
    const streams = s.net.streams.length;
    await s.choose('food');
    expect(s.params(PRODUCTS).some((p) => 'category_id' in p)).toBe(false);
    expect(s.net.streams.length).toBe(streams);
    expect(s.shown()).toEqual(['pos-product-p2', 'pos-open-price-tile']);
  });
});
