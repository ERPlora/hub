// Types of apps/inventory/schemas/products.py for the SDK; what they follow, in ./fields.ts.
import type { AllergenCode } from '@erplora/ui/components';
import type { CustomFieldValueIn, CustomFieldValueOut } from '../../../../base/frontend/operations/custom_fields';
import type { Page } from '../../../../frontend/sdk-types';
import type { DecimalIn, DeletedOut, PageIn, ProductRefIn, ProductStatus, ProductType, Sorted, UnitCode } from './fields';

export interface ProductFiltersIn {
  search?: string;
  name?: string;
  sku?: string;
  price_min?: number;
  price_max?: number;
  stock_min?: DecimalIn;
  stock_max?: DecimalIn;
  status?: ProductStatus;
  /** On sale in the till (active and not sold out); with `include_sold_out`, the active switch alone. */
  is_active?: boolean;
  include_sold_out?: boolean;
  needs_tax_setup?: boolean;
  tracks_stock?: boolean;
  category_id?: string;
  category?: string;
  product_type?: ProductType;
  /** `<field id>:<value>` of the business's own fields that are a choice or a yes or no. */
  field_filters?: string[];
  sort?: Sorted<'name' | 'sku' | 'price' | 'stock' | 'created_at'>;
}

export interface ProductListIn extends PageIn, ProductFiltersIn {}

export interface ForSaleListIn extends PageIn {
  search?: string;
}

/** INVENTORY-F29: true marks it sold out («86»), false puts it back on sale. */
export interface ProductSoldOutIn extends ProductRefIn {
  sold_out: boolean;
}

export interface ProductIn {
  name: string;
  sku: string;
  price: number;
  tax_category_key: string;
  cost?: number;
  initial_stock?: DecimalIn;
  /** `null` takes the business's default from the settings. */
  low_stock_threshold?: DecimalIn | null;
  ean13?: string | null;
  description?: string;
  product_type?: ProductType;
  unit?: UnitCode;
  price_quantity?: DecimalIn;
  pricing_unit?: UnitCode | null;
  /** Kilos a box weighs, more or less, of a product measured by weight; `null`: none. */
  box_weight?: DecimalIn | null;
  /** `null` follows the business's setting. */
  track_stock?: boolean | null;
  /** Where the till groups it: a new product goes in the categories of the products like it. */
  category_ids?: string[];
  allergens?: AllergenCode[];
  /** Absent: active. An inactive one stays out of the till until it is activated. */
  is_active?: boolean;
  /** What its form gives of the business's own fields; absent, none is asked for. */
  field_values?: CustomFieldValueIn[];
}

/** `attempt_key`: the same on a retry, which answers with the product the first try made. */
export interface ProductCreateIn extends ProductIn {
  attempt_key?: string;
}

/** Only the fields sent change; the SKU, the type and the stock are not editable. */
export interface ProductPatchIn extends ProductRefIn {
  name?: string;
  price?: number;
  cost?: number;
  low_stock_threshold?: DecimalIn;
  /** An empty text removes it. */
  ean13?: string;
  description?: string;
  tax_category_key?: string;
  is_active?: boolean;
  unit?: UnitCode;
  price_quantity?: DecimalIn;
  pricing_unit?: UnitCode;
  /** `null` removes it. */
  box_weight?: DecimalIn | null;
  track_stock?: boolean;
  /** All of its categories: replaces the ones it had. */
  category_ids?: string[];
  allergens?: AllergenCode[];
  field_values?: CustomFieldValueIn[];
}

export interface SaleProductOut {
  id: string;
  name: string;
  description: string;
  sku: string;
  product_type: ProductType;
  /** Cents, per `price_quantity` of `pricing_unit`. */
  price: number;
  cost: number | null;
  tax_category_id: string | null;
  tax_category_key: string | null;
  needs_tax_setup: boolean;
  unit: UnitCode;
  price_quantity: string;
  pricing_unit: UnitCode;
  /** Whether stock control applies to it now. */
  tracks_stock: boolean;
  allergens: AllergenCode[];
  /** `catalog:<folder>/<name>`, `file:inventory/products/<uuid7 hex>.webp` or `''`. The server
   *  always sends both; optional only so that the products other apps' tests typed before them still compile. */
  image?: string;
  /** `/p/catalog/…` or `/p/media/<hub>/…`; `''`: none, show the initials (INVENTORY-F32). */
  image_url?: string;
}

export interface ProductOut extends SaleProductOut {
  ean13: string | null;
  stock: string;
  /** Its stock as its list shows it: none while stock control does not apply to it. */
  tracked_stock: string | null;
  low_stock_threshold: string;
  /** Kilos a box weighs, more or less; `null`: none. The server always sends it; optional only so that the products
   *  other apps' tests typed before it still compile. */
  box_weight?: string | null;
  /** Its own decision; `null` follows the business. */
  track_stock: boolean | null;
  is_active: boolean;
  /** Sold out («86», INVENTORY-F29): active, but the till does not offer it. The server always sends it;
   *  optional only so that the products other apps' tests typed before it still compile. */
  is_sold_out?: boolean;
  /** The status the list filters by. */
  status: NonNullable<ProductListIn['status']>;
  category_ids: string[];
  /** Only in the list: its value in each of the business's own fields that has one, by the field's id. */
  field_values?: Record<string, string>;
  /** Only in one product read or saved: the business's own fields with its values. */
  custom_fields?: CustomFieldValueOut[];
  created_at: string;
  updated_at: string;
}

export interface ProductsOut {
  rows: ProductOut[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'inventory.product.list': { input: ProductListIn; output: Page<ProductOut> };
    'inventory.product.get': { input: ProductRefIn; output: ProductOut };
    'inventory.product.list_for_sale': { input: ForSaleListIn; output: Page<SaleProductOut> };
    'inventory.product.create': { input: ProductCreateIn; output: ProductOut };
    'inventory.product.update': { input: ProductPatchIn; output: ProductOut };
    'inventory.product.delete': { input: ProductRefIn; output: DeletedOut };
    'inventory.product.set_sold_out': { input: ProductSoldOutIn; output: ProductOut };
  }
}
