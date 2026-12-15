// Types of apps/pricing/schemas/prices.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { DeletedOut, Kind, PageIn, SortDir } from './fields';

export interface PriceItemListIn extends PageIn {
  price_list_id?: string;
  price_list?: string;
  product_id?: string;
  service_id?: string;
  kind?: Kind;
  search?: string;
  sort?: 'name' | 'min_quantity' | 'price';
  dir?: SortDir;
}

export interface PriceItemIn {
  price_list_id?: string;
  price_list?: string;
  product_id?: string;
  product?: string;
  service_id?: string;
  service?: string;
  price: number;
  min_quantity?: string;
}

export interface PriceItemPatchIn {
  id: string;
  price?: number;
  min_quantity?: string;
}

export interface PriceItemIdIn {
  id: string;
}

export interface PriceItemRefIn {
  id?: string;
  price_list_id?: string;
  price_list?: string;
  product_id?: string;
  product?: string;
  service_id?: string;
  service?: string;
  min_quantity?: string;
}

export interface PriceItemOut {
  id: string;
  price_list_id: string;
  price_list_code: string;
  price_list_name: string;
  kind: Kind;
  product_id: string | null;
  service_id: string | null;
  name: string;
  sku: string | null;
  unit: string | null;
  /** How much of `pricing_unit` both prices are for; null for a service. */
  price_quantity: string | null;
  pricing_unit: string | null;
  base_price: number | null;
  min_quantity: string;
  price: number;
  /** The currency of its list, the one `price` is in (ISO 4217). */
  currency: string;
  updated_at: string;
}

/** One price with the label that names it outside its list. */
export interface PriceItemDetailOut extends PriceItemOut {
  /** How it is named outside its list, in the reader's language: «Shampoo · VIP prices · from 10». */
  label: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'pricing.price_item.list': { input: PriceItemListIn; output: Page<PriceItemOut> };
    'pricing.price_item.get': { input: PriceItemIdIn; output: PriceItemDetailOut };
    'pricing.price_item.add': { input: PriceItemIn; output: PriceItemOut };
    'pricing.price_item.update': { input: PriceItemPatchIn; output: PriceItemOut };
    'pricing.price_item.remove': { input: PriceItemRefIn; output: DeletedOut };
  }
}
