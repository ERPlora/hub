// Types of apps/invoice/schemas/catalog.py for the SDK.

export type CatalogSource = 'product' | 'service';

export interface CatalogItemListIn {
  search?: string | null;
  /** 1 to 50; 20 by default. */
  limit?: number;
}

/** A product of Inventory or a service of Services as an item line takes it. */
export interface CatalogItemOut {
  source: CatalogSource;
  id: string;
  /** Its name, and the quantity its price is for when that is not one unit: «Saffron (100 g)». */
  description: string;
  sku: string;
  /** Without tax, in cents. */
  unit_price: number;
  /** Decimal string: «21.00». */
  tax_rate: string;
  tax_category_key: string;
}

export interface CatalogItemsOut {
  /** The catalogs this person can take items from. */
  sources: CatalogSource[];
  rows: CatalogItemOut[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'invoice.catalog_item.search': { input: CatalogItemListIn; output: CatalogItemsOut };
    'invoice.quote.catalog': { input: CatalogItemListIn; output: CatalogItemsOut };
  }
}
