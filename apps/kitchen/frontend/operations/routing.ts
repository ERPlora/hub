// Types of apps/kitchen/schemas/routing.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { NoInput, PageIn } from './fields';
import type { StationOut } from './stations';

export interface RoutingListIn extends PageIn {
  station?: string | null;
  search?: string;
  sort?: RouteSort;
}

/** The orders `kitchen.routing.list` takes; a leading «-» reverses one. */
export type RouteSort = 'kind' | '-kind' | 'target_name' | '-target_name' | 'station_name' | '-station_name';

export interface RouteOut {
  kind: 'product' | 'category';
  target_id: string;
  target_name: string;
  station_id: string;
  station_name: string;
}

export interface RoutingTargetIn {
  product_id?: string | null;
  product?: string | null;
  category_id?: string | null;
  category?: string | null;
}

export interface RoutingSetIn extends RoutingTargetIn {
  station_id?: string | null;
  station?: string | null;
}

/** Everything a station receives, in full: what is not listed stops going to it. */
export interface RoutingReplaceIn {
  station_id?: string | null;
  station?: string | null;
  category_ids: string[];
  product_ids: string[];
}

/** A live category or product of Inventory and the station it goes to today (none: no station of its own). */
export interface CatalogEntry {
  id: string;
  name: string;
  station_id: string | null;
  station_name: string | null;
}

/** A product also says its SKU: two products may share a name, never a SKU. */
export interface CatalogProduct extends CatalogEntry {
  sku: string;
}

export interface RoutingCatalogOut {
  categories: CatalogEntry[];
  products: CatalogProduct[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'kitchen.routing.list': { input: RoutingListIn; output: Page<RouteOut> };
    'kitchen.routing.set': { input: RoutingSetIn; output: RouteOut };
    'kitchen.routing.clear': { input: RoutingTargetIn; output: RouteOut };
    'kitchen.routing.replace': { input: RoutingReplaceIn; output: StationOut };
    'kitchen.routing.catalog': { input: NoInput; output: RoutingCatalogOut };
  }
}
