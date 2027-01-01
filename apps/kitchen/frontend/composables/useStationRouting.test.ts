// What a station receives, chosen in its window (WORKBOOK «Pantallas · Estaciones»; KITCHEN-F04): the catalogue of
// Inventory read as the window opens (`kitchen.routing.catalog`), what goes to the station ticked, the option that goes
// to another station saying where, a notice for what moves and for what is left without a station, and the save
// (`kitchen.routing.replace`) with both lists in full.
import { describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { mountKitchen, settle } from '../__tests__/mount-kitchen';
import type { RoutingCatalogOut } from '../../../../frontend/generated/operation-types/kitchen';
import { useStationRouting } from './useStationRouting';

const CATALOG = '/api/kitchen/routing/catalog';
const REPLACE = '/api/kitchen/routing/replace';
const entry = (id: string, name: string, station: [string, string] | null = null) => ({
  id,
  name,
  station_id: station?.[0] ?? null,
  station_name: station?.[1] ?? null,
});
const BAR: [string, string] = ['st-bar', 'Bar'];
const GRILL: [string, string] = ['st-grill', 'Grill'];
const CATALOGUE: RoutingCatalogOut = {
  categories: [entry('c-coffees', 'Coffees', BAR), entry('c-drinks', 'Drinks', BAR), entry('c-mains', 'Mains', GRILL), entry('c-salads', 'Salads')],
  products: [
    { ...entry('p-burger', 'Burger', GRILL), sku: 'BUR' },
    { ...entry('p-cake', 'Cake'), sku: 'CAKE' },
    { ...entry('p-steak', 'Steak', GRILL), sku: 'STK' },
    { ...entry('p-water', 'Water', BAR), sku: 'WAT' },
  ],
};

async function setup(stationId: string | null = 'st-grill', answers: Record<string, [number, unknown]> = { [CATALOG]: [200, CATALOGUE] }, locale: 'en' | 'es' = 'en') {
  const exposed: { routing?: ReturnType<typeof useStationRouting> } = {};
  const station = ref(stationId);
  const Host = defineComponent({
    setup() {
      exposed.routing = useStationRouting(() => station.value);
      return () => h('p');
    },
  });
  const m = await mountKitchen(Host, { answers, locale });
  const routing = exposed.routing!;
  const reading = routing.read();
  const whileLoading = routing.state.value;
  await reading;
  await settle();
  return { ...m, routing, station, whileLoading };
}

describe('useStationRouting', () => {
  it('reads the catalogue, waits while it loads and ticks what already goes to the station', async () => {
    const s = await setup();
    expect(s.whileLoading).toBe('loading');
    expect(s.sent()[0]).toMatchObject({ method: 'GET', path: CATALOG });
    expect(s.routing.state.value).toBe('ready');
    expect(s.routing.picked.value).toEqual({ categories: ['c-mains'], products: ['p-burger', 'p-steak'] });
    expect([s.routing.changed.value, s.routing.edits.value, s.routing.notices.value]).toEqual([false, null, []]);
  });

  it('an option that goes to another station says where; a product says its SKU, which two of the same name never share', async () => {
    const s = await setup();
    expect(s.routing.options.value.categories.map((o) => o.label)).toEqual(['Coffees · at Bar', 'Drinks · at Bar', 'Mains', 'Salads']);
    expect(s.routing.options.value.products.map((o) => o.label)).toEqual(['Burger (BUR)', 'Cake (CAKE)', 'Steak (STK)', 'Water (WAT) · at Bar']);
  });

  it('for a new station everything that goes somewhere is somewhere else, and nothing is ticked', async () => {
    const s = await setup(null);
    expect(s.routing.picked.value).toEqual({ categories: [], products: [] });
    expect(s.routing.options.value.categories.map((o) => o.label)).toContain('Mains · at Grill');
  });

  it('ticking what goes to another station says it stops going there, one notice per station', async () => {
    const s = await setup();
    s.routing.pick('categories', ['c-mains', 'c-drinks']);
    expect(s.routing.notices.value).toEqual(['Drinks stops going to Bar']);
    s.routing.pick('categories', ['c-mains', 'c-drinks', 'c-coffees']);
    s.routing.pick('products', ['p-burger', 'p-steak', 'p-water']);
    expect(s.routing.notices.value).toEqual(['Coffees, Drinks, and Water (WAT) stop going to Bar']);
  });

  it('unticking a category leaves it with no station; unticking a product sends it by its category', async () => {
    const s = await setup();
    s.routing.pick('categories', []);
    s.routing.pick('products', []);
    expect(s.routing.notices.value).toEqual([
      'Mains goes to “No station”',
      'Burger (BUR) and Steak (STK) will go by their category or to “No station”',
    ]);
    s.routing.pick('products', ['p-steak']);
    expect(s.routing.notices.value.at(-1)).toBe('Burger (BUR) will go by its category or to “No station”');
  });

  it('says it in Spanish', async () => {
    const s = await setup('st-grill', { [CATALOG]: [200, CATALOGUE] }, 'es');
    expect(s.routing.options.value.categories[0].label).toBe('Coffees · en Bar');
    s.routing.pick('categories', ['c-drinks', 'c-coffees']);
    s.routing.pick('products', ['p-burger']);
    expect(s.routing.notices.value).toEqual([
      'Coffees y Drinks dejan de ir a Bar',
      'Mains pasa a «Sin estación»',
      'Steak (STK) irá por su categoría o a «Sin estación»',
    ]);
  });

  it('is changed only while the ticks differ from what goes to the station', async () => {
    const s = await setup();
    s.routing.pick('products', ['p-steak', 'p-burger', 'p-cake']);
    expect([s.routing.changed.value, s.routing.edits.value]).toEqual([true, { categories: ['c-mains'], products: ['p-steak', 'p-burger', 'p-cake'] }]);
    s.routing.pick('products', ['p-steak', 'p-burger']);
    expect([s.routing.changed.value, s.routing.edits.value]).toEqual([false, null]);
  });

  it('saves both lists in full for the station it is given', async () => {
    const s = await setup();
    s.answerBy({ [REPLACE]: [200, { id: 'st-grill' }] });
    s.routing.pick('categories', ['c-mains', 'c-salads']);
    await s.routing.save('st-grill');
    expect(s.sent().at(-1)).toEqual({
      method: 'POST',
      path: REPLACE,
      query: {},
      body: { station_id: 'st-grill', category_ids: ['c-mains', 'c-salads'], product_ids: ['p-burger', 'p-steak'] },
    });
  });

  it('a refused save keeps its error to show in the window', async () => {
    const s = await setup();
    const refusal = { error: { code: 'kitchen.station_inactive', message: 'That station is switched off: switch it on or choose another one.' } };
    s.answerBy({ [REPLACE]: [409, refusal] });
    s.routing.pick('categories', ['c-salads']);
    await expect(s.routing.save('st-grill')).rejects.toBeTruthy();
    expect(s.routing.error.value).toMatchObject({ code: 'kitchen.station_inactive' });
  });

  it('when the catalogue cannot be read it says so and nothing changes', async () => {
    const s = await setup('st-grill', { [CATALOG]: [500, { error: { code: 'error', message: 'Down' } }] });
    expect(s.routing.state.value).toBe('failed');
    expect([s.routing.picked.value, s.routing.changed.value]).toEqual([{ categories: [], products: [] }, false]);
  });
});
