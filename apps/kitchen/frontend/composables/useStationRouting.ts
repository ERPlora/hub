// What a station receives, chosen in its window (WORKBOOK «Pantallas · Estaciones»; KITCHEN-F04): the catalogue of
// Inventory with the station each category and product goes to today (`kitchen.routing.catalog`, read as the window
// opens), what the person ticks, the notice of what that moves or leaves without a station, and the save of both lists
// in full (`kitchen.routing.replace`). A category or a product goes to a single station, so ticking one of another
// station takes it from there.
import { useCommand, useLiveClient } from '@erplora/ui/sdk';
import { computed, ref, shallowRef } from 'vue';

import { joinList } from '../lib/format';
import type { CatalogEntry, CatalogProduct, RoutingCatalogOut } from '../operations/routing';
import type { StationOut } from '../operations/stations';
import { type Translate, useLocale, useT } from './useT';

export type RoutingKind = 'categories' | 'products';
export type Picked = Record<RoutingKind, string[]>;
export interface RoutingOption {
  value: string;
  label: string;
}
/** The catalogue is being read, was read, or could not be. */
export type CatalogState = 'loading' | 'ready' | 'failed';

const KINDS: readonly RoutingKind[] = ['categories', 'products'];
const NOTHING: Picked = { categories: [], products: [] };
const EMPTY: RoutingCatalogOut = { categories: [], products: [] };

const sameIds = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((id) => b.includes(id));

/** What the window's selections are built from: the catalogue, what goes to the station today and what is ticked. */
interface Routing {
  catalog: RoutingCatalogOut;
  original: Picked;
  picked: Picked;
  station: string | null;
}

/** How an entry is named: a product with its SKU («Burger (BUR)»), since two products may share a name. */
function shownName(entry: CatalogEntry | CatalogProduct): string {
  return 'sku' in entry && entry.sku ? `${entry.name} (${entry.sku})` : entry.name;
}

/** An option of a selection: the entry's name, and where it goes when that is another station. */
function optionsOf(kind: RoutingKind, routing: Routing, t: Translate): RoutingOption[] {
  return routing.catalog[kind].map((entry) => ({
    value: entry.id,
    label: entry.station_id && entry.station_id !== routing.station ? t('kitchen.stations.form.elsewhere', { name: shownName(entry), station: entry.station_name }) : shownName(entry),
  }));
}

/** What the ticks take from other stations, by the station they leave. */
function movedByStation(routing: Routing): Map<string, string[]> {
  const moved = new Map<string, string[]>();
  for (const kind of KINDS) {
    for (const entry of routing.catalog[kind]) {
      if (!routing.picked[kind].includes(entry.id) || !entry.station_id || entry.station_id === routing.station) continue;
      const where = entry.station_name ?? '';
      moved.set(where, [...(moved.get(where) ?? []), shownName(entry)]);
    }
  }
  return moved;
}

/** The notices of the selections: what moves from each other station, then what is left without this one. */
function noticesOf(routing: Routing, t: Translate, locale: string): string[] {
  const moves = [...movedByStation(routing)].map(([station, names]) =>
    t('kitchen.stations.form.moves', { names: joinList(names, locale), station, n: names.length }),
  );
  const left = (kind: RoutingKind) =>
    routing.catalog[kind].filter((e) => routing.original[kind].includes(e.id) && !routing.picked[kind].includes(e.id)).map(shownName);
  const categories = left('categories');
  const products = left('products');
  return [
    ...moves,
    ...(categories.length ? [t('kitchen.stations.form.categoriesLeave', { names: joinList(categories, locale), n: categories.length })] : []),
    ...(products.length ? [t('kitchen.stations.form.productsLeave', { names: joinList(products, locale), n: products.length })] : []),
  ];
}

/** `station` is the station being edited (`null` while it is a new one). */
export function useStationRouting(station: () => string | null) {
  const client = useLiveClient();
  const t = useT();
  const locale = useLocale();
  const replace = useCommand('kitchen.routing.replace');
  const catalog = shallowRef<RoutingCatalogOut>(EMPTY);
  const state = ref<CatalogState>('loading');
  const picked = ref<Picked>(NOTHING);
  let asked = 0;

  const original = computed<Picked>(() => {
    const own = (kind: RoutingKind) => catalog.value[kind].filter((e) => e.station_id !== null && e.station_id === station()).map((e) => e.id);
    return { categories: own('categories'), products: own('products') };
  });
  const routing = computed<Routing>(() => ({ catalog: catalog.value, original: original.value, picked: picked.value, station: station() }));

  async function read(): Promise<void> {
    const mine = ++asked;
    state.value = 'loading';
    catalog.value = EMPTY;
    picked.value = NOTHING;
    try {
      const answer = await client.api.call('kitchen.routing.catalog', {});
      if (mine !== asked) return;
      catalog.value = answer;
      picked.value = { ...original.value };
      state.value = 'ready';
    } catch {
      if (mine === asked) state.value = 'failed';
    }
  }

  const changed = computed(() => KINDS.some((kind) => !sameIds(picked.value[kind], original.value[kind])));
  /** Whether the ticks add something the station does not receive yet: a station switched off takes nothing new. */
  const adds = computed(() => KINDS.some((kind) => picked.value[kind].some((id) => !original.value[kind].includes(id))));
  /** What the person changed, for the window's unsaved-changes check; `null` while it is as it was read. */
  const edits = computed<Picked | null>(() => (changed.value ? picked.value : null));
  const options = computed(() => ({ categories: optionsOf('categories', routing.value, t), products: optionsOf('products', routing.value, t) }));
  const notices = computed(() => noticesOf(routing.value, t, locale.value));

  function pick(kind: RoutingKind, ids: string[]): void {
    picked.value = { ...picked.value, [kind]: ids };
  }

  /** Saves both lists in full for `stationId`; a refusal stays in `error` for the window to show. */
  function save(stationId: string): Promise<StationOut> {
    return replace.run({ station_id: stationId, category_ids: picked.value.categories, product_ids: picked.value.products });
  }

  return { state, picked, options, notices, changed, adds, edits, read, pick, save, pending: replace.pending, error: replace.error };
}
