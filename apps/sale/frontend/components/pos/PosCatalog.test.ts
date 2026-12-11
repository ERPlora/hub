// The till's catalogue column (WORKBOOK «Vender»; SALE-F01 step 1, F07): Inventory's categories with
// their counts, the magnifier, the ⋮ screen menu, the notices and the grid, which asks its articles 100
// at a time per category (more = one more window, never a bigger `limit`) and searches on the server.
// A sellable tap is handed up; a blocked one says why and adds nothing; Inventory off is explained and
// the open price stays.
import { RELEASE_GRACE_MS } from '@erplora/ui/sdk';
import { dismissToast, toastWarning } from '@erplora/ui/shell';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { click, errorFrame, flush, mountSale, taxSettings } from '../../__tests__/mount-sale';
import { category, page, product, service } from './__tests__/fixtures';
import { shownById, tilesOnScreen } from './__tests__/on-screen';
import CategoryStrip from './CategoryStrip.vue';
import PosCatalog from './PosCatalog.vue';
import ProductGrid from './ProductGrid.vue';
import ProductSearch from './ProductSearch.vue';
import ServiceTiles from './ServiceTiles.vue';
import SpeakKey from './SpeakKey.vue';

vi.mock('@erplora/ui/shell', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/shell')>()),
  toastWarning: vi.fn(),
  dismissToast: vi.fn(() => true),
}));

afterEach(() => {
  vi.mocked(toastWarning).mockClear();
  vi.mocked(dismissToast).mockClear();
});

const PRODUCTS = 'inventory.product.list';
/** The refused article, followed while its notice is up. */
const GET = 'inventory.product.get';
const CATEGORIES = 'inventory.category.list';
// The grid shows what is sold out too, greyed (SALE-F07), and the count of «All» counts what the grid shows:
// «All · 2» over two tiles, one of them greyed.
const GRID = { is_active: true, include_sold_out: true, sort: 'name' };

async function setup(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  const m = await mountSale(PosCatalog, { props: { showProducts: true, ...props }, locale });
  await m.live();
  const grid = () => m.wrapper.findComponent(ProductGrid);
  const gridParams = () => m.params(PRODUCTS).filter((p) => p.sort === 'name');
  return { ...m, grid, gridParams };
}

/** A refused tap's notice is up; leaving the till for `elsewhere` takes it away, and coming back does not bring it back. */
async function leavingTheTillDropsTheNotice(s: Awaited<ReturnType<typeof setup>>, elsewhere: string) {
  expect(s.find('pos-tap-notice').exists()).toBe(true);
  await s.router.push(elsewhere);
  await flush();
  expect(s.find('pos-tap-notice').exists()).toBe(false);
  await s.router.push('/sale/pos');
  await flush();
  expect(s.find('pos-tap-notice').exists()).toBe(false);
}

describe('PosCatalog: what it asks', () => {
  it('follows the categories by the position the business gave them, the count of «All» and the first 100 articles of every category', async () => {
    const s = await setup();
    expect(s.params(CATEGORIES)).toEqual([{ sort: 'order', limit: 100, offset: 0 }]);
    expect(s.params(PRODUCTS)).toEqual(
      expect.arrayContaining([
        { is_active: true, include_sold_out: true, limit: 1, offset: 0 },
        { ...GRID, limit: 100, offset: 0 },
      ]),
    );
  });

  it('a category of a catalogue bigger than the windows open asks its own articles; «Load more» asks the next 100 as one more subscription', async () => {
    const s = await setup();
    await s.result(PRODUCTS, page([product()], 250), GRID);
    await s.result(CATEGORIES, page([category({ id: 'c1' })]));
    s.wrapper.findComponent(CategoryStrip).vm.$emit('update:modelValue', 'c1');
    await s.reopen();
    // «All»'s articles stay followed, ready for going back.
    const all = { ...GRID, limit: 100, offset: 0 };
    expect(s.gridParams()).toEqual([all, { ...GRID, category_id: 'c1', limit: 100, offset: 0 }]);
    await s.result(PRODUCTS, page([product()], 250), { category_id: 'c1' });
    expect(s.grid().props('hasMore')).toBe(true);
    s.grid().vm.$emit('loadMore');
    await s.reopen();
    expect(s.gridParams()).toEqual([
      all,
      { ...GRID, category_id: 'c1', limit: 100, offset: 0 },
      { ...GRID, category_id: 'c1', limit: 100, offset: 100 },
    ]);
    expect(s.gridParams().every((p) => (p.limit as number) <= 100)).toBe(true);
  });

  it('paints the counts and the products the server answers', async () => {
    const s = await setup();
    await s.result(CATEGORIES, page([category({ id: 'c1', name: 'Drinks' })]));
    await s.result(PRODUCTS, page([], 7, 1), { limit: 1, needs_tax_setup: undefined });
    await s.result(PRODUCTS, page([product({ id: 'p1' }), product({ id: 'p2' })]), { sort: 'name' });
    expect(s.wrapper.findComponent(CategoryStrip).props('allCount')).toBe(7);
    expect(s.find('pos-category-c1').exists()).toBe(true);
    expect(s.find('pos-product-p1').exists()).toBe(true);
    expect(s.find('pos-product-p2').exists()).toBe(true);
  });
});

describe('PosCatalog: taps', () => {
  it('hands a sellable article up', async () => {
    const s = await setup();
    const coffee = product({ id: 'p1' });
    await s.result(PRODUCTS, page([coffee]), { sort: 'name' });
    await click(s.find('pos-product-p1').element);
    expect(s.wrapper.emitted('add')).toEqual([[coffee]]);
  });

  it('a blocked article adds nothing: the reason goes above the grid and in a warning toast', async () => {
    const s = await setup({}, 'es');
    await s.result(PRODUCTS, page([product({ id: 'p1', needs_tax_setup: true })]), { sort: 'name' });
    await click(s.find('pos-product-p1').element);
    expect(s.wrapper.emitted('add')).toBeUndefined();
    const reason = 'No se puede vender: sin categoría fiscal. Falta configurar el IVA.';
    expect(s.find('pos-tap-notice').text()).toBe(reason);
    expect(toastWarning).toHaveBeenCalledExactlyOnceWith(reason, { id: expect.any(String) });
  });

  it('in the Canary Islands the reason of a blocked tap names the IGIC', async () => {
    const s = await setup({}, 'es');
    await s.result('tax.settings.get', taxSettings('igic'));
    await s.result(PRODUCTS, page([product({ id: 'p1', needs_tax_setup: true })]), { sort: 'name' });
    await click(s.find('pos-product-p1').element);
    const reason = 'No se puede vender: sin categoría fiscal. Falta configurar el IGIC.';
    expect(s.find('pos-tap-notice').text()).toBe(reason);
    expect(toastWarning).toHaveBeenCalledExactlyOnceWith(reason, { id: expect.any(String) });
  });

  it('a sold-out article adds nothing: «… is sold out.» goes above the grid and in a warning toast', async () => {
    const s = await setup({}, 'es');
    await s.result(PRODUCTS, page([product({ id: 'p1', name: 'Croquetas', is_sold_out: true })]), { sort: 'name' });
    await click(s.find('pos-product-p1').element);
    expect(s.wrapper.emitted('add')).toBeUndefined();
    const reason = '«Croquetas» está agotado.';
    expect(s.find('pos-tap-notice').text()).toBe(reason);
    expect(toastWarning).toHaveBeenCalledExactlyOnceWith(reason, { id: expect.any(String) });
  });

  it('the next sellable tap clears that notice', async () => {
    const s = await setup();
    await s.result(PRODUCTS, page([product({ id: 'p1', needs_tax_setup: true }), product({ id: 'p2' })]), { sort: 'name' });
    await click(s.find('pos-product-p1').element);
    await click(s.find('pos-product-p2').element);
    expect(s.find('pos-tap-notice').exists()).toBe(false);
  });

  it('the sold-out notice goes the moment the product is back on sale, without another tap', async () => {
    const s = await setup({}, 'es');
    await s.result(PRODUCTS, page([product({ id: 'p1', name: 'Croquetas', is_sold_out: true })]), { sort: 'name' });
    await click(s.find('pos-product-p1').element);
    await s.reopen();
    expect(s.params(GET)).toEqual([{ id: 'p1' }]);
    await s.result(GET, product({ id: 'p1', name: 'Croquetas', is_sold_out: true }));
    expect(s.find('pos-tap-notice').text()).toBe('«Croquetas» está agotado.');
    await s.result(GET, product({ id: 'p1', name: 'Croquetas', is_sold_out: false }), {}, 2);
    expect(s.find('pos-tap-notice').exists()).toBe(false);
    expect(s.wrapper.emitted('add')).toBeUndefined();
    await s.clock.advance(RELEASE_GRACE_MS);
    expect(s.params(GET)).toEqual([]);
  });

  it('the toast that said why goes with the notice, and only then', async () => {
    const s = await setup();
    await s.result(PRODUCTS, page([product({ id: 'p1', name: 'Croquettes', is_sold_out: true })]), { sort: 'name' });
    await click(s.find('pos-product-p1').element);
    await s.reopen();
    const named = vi.mocked(toastWarning).mock.calls[0]?.[1]?.id;
    expect(named).toEqual(expect.any(String));
    await s.result(GET, product({ id: 'p1', name: 'Croquettes', is_sold_out: true }));
    expect(dismissToast).not.toHaveBeenCalled();
    await s.result(GET, product({ id: 'p1', name: 'Croquettes', is_sold_out: false }), {}, 2);
    expect(dismissToast).toHaveBeenCalledExactlyOnceWith(named);
  });

  it('a sold-out article picked in the search is followed too: it is not on the grid in use', async () => {
    const s = await setup();
    await click(s.find('pos-search-trigger').element);
    s.wrapper.findComponent(ProductSearch).vm.$emit('pick', product({ id: 'p7', name: 'Croquettes', is_sold_out: true }));
    await s.reopen();
    expect(s.find('pos-tap-notice').text()).toBe('“Croquettes” is sold out.');
    await s.result(GET, product({ id: 'p7', name: 'Croquettes', is_sold_out: false }));
    expect(s.find('pos-tap-notice').exists()).toBe(false);
  });

  it('the notice stays while the reason holds: back on sale clears «sold out», only a tax category clears «no VAT»', async () => {
    const s = await setup();
    await s.result(PRODUCTS, page([product({ id: 'p1', needs_tax_setup: true })]), { sort: 'name' });
    await click(s.find('pos-product-p1').element);
    await s.reopen();
    await s.result(GET, product({ id: 'p1', needs_tax_setup: true, is_sold_out: false }));
    expect(s.find('pos-tap-notice').exists()).toBe(true);
    await s.result(GET, product({ id: 'p1', needs_tax_setup: false }), {}, 2);
    expect(s.find('pos-tap-notice').exists()).toBe(false);
  });

  it('a sold-out article back on sale but still without VAT drops «sold out»: the tile says what is missing', async () => {
    const s = await setup();
    await s.result(PRODUCTS, page([product({ id: 'p1', is_sold_out: true, needs_tax_setup: true })]), { sort: 'name' });
    await click(s.find('pos-product-p1').element);
    await s.reopen();
    await s.result(GET, product({ id: 'p1', is_sold_out: false, needs_tax_setup: true }));
    expect(s.find('pos-tap-notice').exists()).toBe(false);
  });

  it('a second refused article is followed instead of the first: the first back on sale changes nothing', async () => {
    const s = await setup();
    await s.result(PRODUCTS, page([product({ id: 'p1', is_sold_out: true }), product({ id: 'p2', name: 'Tea', is_sold_out: true })]), {
      sort: 'name',
    });
    await click(s.find('pos-product-p1').element);
    await s.reopen();
    await click(s.find('pos-product-p2').element);
    await s.reopen();
    await s.result(GET, product({ id: 'p1', is_sold_out: false }), { id: 'p1' });
    expect(s.find('pos-tap-notice').text()).toBe('“Tea” is sold out.');
    await s.clock.advance(RELEASE_GRACE_MS);
    expect(s.params(GET)).toEqual([{ id: 'p2' }]);
    await s.result(GET, product({ id: 'p2', name: 'Tea', is_sold_out: false }), { id: 'p2' });
    expect(s.find('pos-tap-notice').exists()).toBe(false);
  });

  it('leaving the till takes the notice away; coming back does not bring it back', async () => {
    const s = await setup();
    await s.result(PRODUCTS, page([product({ id: 'p1', is_sold_out: true })]), { sort: 'name' });
    await click(s.find('pos-product-p1').element);
    await leavingTheTillDropsTheNotice(s, '/inventory/products');
  });

  it('a change of the query alone (the same till) keeps the notice', async () => {
    const s = await setup();
    await s.result(PRODUCTS, page([product({ id: 'p1', is_sold_out: true })]), { sort: 'name' });
    await click(s.find('pos-product-p1').element);
    await s.router.push({ path: '/sale/pos', query: { order: 'o1' } });
    await flush();
    expect(s.find('pos-tap-notice').exists()).toBe(true);
  });

  it('the open-price tile is handed up', async () => {
    const s = await setup();
    await click(s.find('pos-open-price-tile').element);
    expect(s.wrapper.emitted('openPrice')).toHaveLength(1);
  });
});

describe('PosCatalog: search', () => {
  it('the magnifier opens the search; a pick there is a tap on the product and closes it', async () => {
    const s = await setup();
    const trigger = s.find('pos-search-trigger');
    expect(trigger.attributes('aria-label')).toBe('Search');
    expect(s.wrapper.findComponent(ProductSearch).exists()).toBe(false);
    await click(trigger.element);
    expect(trigger.attributes('aria-pressed')).toBe('true');
    const coffee = product({ id: 'p9' });
    s.wrapper.findComponent(ProductSearch).vm.$emit('pick', coffee);
    await s.reopen();
    expect(s.wrapper.emitted('add')).toEqual([[coffee]]);
    expect(s.wrapper.findComponent(ProductSearch).exists()).toBe(false);
  });
});

describe('PosCatalog: the «Speak» key', () => {
  it('sits in the strip, with products hidden too (who sees it: SpeakKey.test.ts)', async () => {
    for (const showProducts of [true, false]) {
      const s = await setup({ showProducts });
      expect(s.wrapper.get('.pos-catalog__bar').findComponent(SpeakKey).exists(), `showProducts=${showProducts}`).toBe(true);
      s.wrapper.unmount();
    }
  });
});

describe('PosCatalog: states', () => {
  it('Inventory off: the grid says so and the open price stays', async () => {
    const s = await setup({}, 'es');
    s.net.lastStream().push(errorFrame(s.subId(PRODUCTS, { sort: 'name' }), 'app_inactive'));
    await s.reopen();
    expect(s.find('pos-grid-empty').text()).toBe(
      'Inventario no está activa, así que no hay rejilla de productos. Puedes cobrar ventas a precio libre; actívala desde Aplicaciones para vender desde un catálogo.',
    );
    expect(s.find('pos-open-price-tile').exists()).toBe(true);
    expect(s.find('pos-catalog-error').exists()).toBe(false);
  });

  it('a catalogue that does not load says it with «Retry»; the open price stays', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(PRODUCTS, { sort: 'name' }), 'internal_error'));
    await s.reopen();
    expect(s.find('pos-catalog-error').text()).toContain('The catalogue could not be loaded.');
    const streams = s.net.streams.length;
    await click(s.find('pos-catalog-retry').element);
    await s.reopen();
    expect(s.net.streams.length).toBeGreaterThan(streams);
    expect(s.find('pos-open-price-tile').exists()).toBe(true);
  });

  it('with products hidden by the settings only the open price is offered', async () => {
    const s = await setup({ showProducts: false });
    expect(s.wrapper.findComponent(CategoryStrip).exists()).toBe(false);
    expect(s.find('pos-search-trigger').exists()).toBe(false);
    await s.result(PRODUCTS, page([product({ id: 'p1' })]), { sort: 'name' });
    expect(s.find('pos-product-p1').exists()).toBe(false);
    expect(s.find('pos-open-price-tile').exists()).toBe(true);
  });
});

describe('PosCatalog: the services of Services (SALE-F38)', () => {
  const SERVICES = 'service.service.list_for_sale';

  it('without services nothing of Services is asked nor shown', async () => {
    const s = await setup();
    expect(s.params(SERVICES)).toEqual([]);
    expect(s.find('pos-category-services').exists()).toBe(false);
    expect(s.wrapper.findComponent(ServiceTiles).exists()).toBe(false);
  });

  it('with services, the «Services» chip carries their count and shows them alone, without the products', async () => {
    const s = await setup({ showServices: true });
    expect(s.params(SERVICES)).toEqual([{ limit: 100, offset: 0 }]);
    await s.result(SERVICES, page([service({ id: 'sv1' }), service({ id: 'sv2', name: 'Color' })], 2));
    await s.result(PRODUCTS, page([product({ id: 'p1' })]), GRID);
    const strip = s.wrapper.findComponent(CategoryStrip);
    expect(strip.props()).toMatchObject({ withServices: true, servicesCount: 2 });
    expect(tilesOnScreen(s.wrapper)).toEqual(['pos-service-sv1', 'pos-service-sv2', 'pos-product-p1', 'pos-open-price-tile']);
    strip.vm.$emit('update:modelValue', 'services');
    await s.reopen();
    expect(tilesOnScreen(s.wrapper)).toEqual(['pos-service-sv1', 'pos-service-sv2']);
    expect(s.wrapper.findComponent(ServiceTiles).props('alone')).toBe(true);
  });

  it('a sellable service is handed up; one without VAT says why and adds nothing', async () => {
    const s = await setup({ showServices: true }, 'es');
    await s.result(SERVICES, page([service({ id: 'sv1' }), service({ id: 'sv2', needs_tax_setup: true })]));
    s.wrapper.findComponent(CategoryStrip).vm.$emit('update:modelValue', 'services');
    await s.reopen();
    await click(s.find('pos-service-sv1').element);
    expect(s.wrapper.emitted('service')).toEqual([[service({ id: 'sv1' })]]);
    await click(s.find('pos-service-sv2').element);
    expect(s.wrapper.emitted('service')).toHaveLength(1);
    expect(s.find('pos-tap-notice').text()).toBe('No se puede vender: sin categoría fiscal. Falta configurar el IVA.');
  });

  describe('the notice of a service without VAT', () => {
    const SERVICE = 'service.service.get';

    /** The till on «Services» with `rows`, the service `sv2` without VAT among them, and that service tapped. */
    async function refused(rows = [service({ id: 'sv2', needs_tax_setup: true })]) {
      const s = await setup({ showServices: true });
      await s.result(SERVICES, page(rows));
      s.wrapper.findComponent(CategoryStrip).vm.$emit('update:modelValue', 'services');
      await s.reopen();
      await click(s.find('pos-service-sv2').element);
      await s.reopen();
      return s;
    }

    it('follows that service and nothing of Inventory', async () => {
      const s = await refused();
      expect(s.params(SERVICE)).toEqual([{ id: 'sv2' }]);
      expect(s.params(GET)).toEqual([]);
    });

    it('stays while it has no tax category; goes, with its toast, the moment it has one, and nothing is added', async () => {
      const s = await refused();
      const named = vi.mocked(toastWarning).mock.calls[0]?.[1]?.id;
      expect(named).toEqual(expect.any(String));
      await s.result(SERVICE, service({ id: 'sv2', needs_tax_setup: true }));
      expect(s.find('pos-tap-notice').exists()).toBe(true);
      expect(dismissToast).not.toHaveBeenCalled();
      await s.result(SERVICE, service({ id: 'sv2', needs_tax_setup: false }), {}, 2);
      expect(s.find('pos-tap-notice').exists()).toBe(false);
      expect(dismissToast).toHaveBeenCalledExactlyOnceWith(named);
      expect(s.wrapper.emitted('service')).toBeUndefined();
      await s.clock.advance(RELEASE_GRACE_MS);
      expect(s.params(SERVICE)).toEqual([]);
    });

    it('a service picked in the search is followed too: the grid in use may not show it', async () => {
      const s = await setup({ showServices: true });
      await click(s.find('pos-search-trigger').element);
      s.wrapper.findComponent(ProductSearch).vm.$emit('pickService', service({ id: 'sv7', needs_tax_setup: true }));
      await s.reopen();
      expect(s.find('pos-tap-notice').exists()).toBe(true);
      await s.result(SERVICE, service({ id: 'sv7', needs_tax_setup: false }));
      expect(s.find('pos-tap-notice').exists()).toBe(false);
    });

    it('a second refused service is followed instead of the first: the first getting its category changes nothing', async () => {
      const s = await refused([service({ id: 'sv2', needs_tax_setup: true }), service({ id: 'sv3', needs_tax_setup: true })]);
      await click(s.find('pos-service-sv3').element);
      await s.reopen();
      await s.result(SERVICE, service({ id: 'sv2', needs_tax_setup: false }), { id: 'sv2' });
      expect(s.find('pos-tap-notice').exists()).toBe(true);
      await s.clock.advance(RELEASE_GRACE_MS);
      expect(s.params(SERVICE)).toEqual([{ id: 'sv3' }]);
      await s.result(SERVICE, service({ id: 'sv3', needs_tax_setup: false }), { id: 'sv3' });
      expect(s.find('pos-tap-notice').exists()).toBe(false);
    });

    it('a refused article after it takes over: the service is let go and the article is followed', async () => {
      const s = await refused();
      await s.result(PRODUCTS, page([product({ id: 'p1', name: 'Tea', is_sold_out: true })]), { sort: 'name' });
      s.wrapper.findComponent(CategoryStrip).vm.$emit('update:modelValue', '');
      await s.reopen();
      await click(s.find('pos-product-p1').element);
      await s.reopen();
      await s.clock.advance(RELEASE_GRACE_MS);
      expect(s.params(SERVICE)).toEqual([]);
      expect(s.params(GET)).toEqual([{ id: 'p1' }]);
      expect(s.find('pos-tap-notice').text()).toBe('“Tea” is sold out.');
    });

    it('the next sellable tap clears the notice and lets the service go', async () => {
      const s = await refused([service({ id: 'sv1' }), service({ id: 'sv2', needs_tax_setup: true })]);
      expect(s.params(SERVICE)).toEqual([{ id: 'sv2' }]);
      await click(s.find('pos-service-sv1').element);
      await s.reopen();
      expect(s.find('pos-tap-notice').exists()).toBe(false);
      await s.clock.advance(RELEASE_GRACE_MS);
      expect(s.params(SERVICE)).toEqual([]);
    });

    it('leaving the till takes the notice away; coming back does not bring it back', async () => {
      await leavingTheTillDropsTheNotice(await refused(), '/service/services');
    });
  });

  it('with products hidden, the services come first and «All» keeps the open price', async () => {
    const s = await setup({ showProducts: false, showServices: true });
    await s.result(SERVICES, page([service()]));
    expect(tilesOnScreen(s.wrapper)).toEqual(['pos-service-sv1']);
    expect(s.find('pos-search-trigger').exists()).toBe(false);
    s.wrapper.findComponent(CategoryStrip).vm.$emit('update:modelValue', '');
    await s.reopen();
    expect(tilesOnScreen(s.wrapper)).toEqual(['pos-service-sv1', 'pos-open-price-tile']);
  });

  it('the search looks for services too, and a service found is handed up', async () => {
    const s = await setup({ showServices: true });
    await click(s.find('pos-search-trigger').element);
    expect(s.wrapper.findComponent(ProductSearch).props('withServices')).toBe(true);
    s.wrapper.findComponent(ProductSearch).vm.$emit('pickService', service({ id: 'sv7' }));
    await s.reopen();
    expect(s.wrapper.emitted('service')).toEqual([[service({ id: 'sv7' })]]);
    expect(s.wrapper.findComponent(ProductSearch).exists()).toBe(false);
  });
});

describe('PosCatalog: the menus of Menus (SALE-F12)', () => {
  const MENUS = 'combo.combo.for_sale';
  const MENU = { id: 'm1', name: 'Menu of the day', kitchen_name: '', price: 1350, supply_kind: 'service' as const, sort_order: 0, groups: [] };

  it('without menus nothing of Menus is asked nor shown', async () => {
    const s = await setup();
    expect(s.params(MENUS)).toEqual([]);
  });

  it('with menus, «All» shows them first in the grid, before the products', async () => {
    const s = await setup({ showCombos: true });
    await s.result(MENUS, page([MENU]));
    await s.result(PRODUCTS, page([product()]), GRID);
    expect(tilesOnScreen(s.wrapper).slice(0, 2)).toEqual(['pos-menu-m1', 'pos-product-p1']);
  });

  it('a category of products leaves the menus out; a menu tapped is handed up', async () => {
    const s = await setup({ showCombos: true });
    await s.result(MENUS, page([MENU]));
    await click(s.find('pos-menu-m1').element);
    expect(s.wrapper.emitted('combo')).toEqual([[MENU]]);
    await s.result(CATEGORIES, page([category({ id: 'c1' })]));
    s.wrapper.findComponent(CategoryStrip).vm.$emit('update:modelValue', 'c1');
    await s.reopen();
    expect(shownById(s.wrapper, 'pos-menu-m1')).toBe(false);
  });
});

describe('PosCatalog: the VeriFactu notice (SALE-F07)', () => {
  it('asks VeriFactu only when the page says it is on and readable', async () => {
    expect((await setup()).params('verifactu.config.get')).toEqual([]);
    expect((await setup({ fiscal: true })).params('verifactu.config.get')).toEqual([{}]);
  });
});
