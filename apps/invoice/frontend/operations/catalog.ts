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
  /** Without tax, in cents; null while its tax category has no rule. */
  unit_price: number | null;
  /** Decimal string: «21.00»; null while its tax category has no rule. */
  tax_rate: string | null;
  tax_category_key: string;
  /** Why it cannot be taken yet, in the reader's language: its tax category has no rule. Empty when it can. */
  no_tax_rule: string;
}

/** Inventory or Services while it is not on in the business. */
export interface CatalogAppNotOn {
  id: string;
  name: string;
  summary: string;
  state: 'on' | 'off' | 'blocked' | 'creating' | 'failed';
  mandatory: boolean;
  /** It is off and this person may turn it on. */
  may_turn_on: boolean;
}

export interface CatalogItemsOut {
  /** The catalogs this person can take items from. */
  sources: CatalogSource[];
  rows: CatalogItemOut[];
  /** The apps whose catalog was not searched because they are not on. */
  apps_not_on: CatalogAppNotOn[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'invoice.catalog_item.search': { input: CatalogItemListIn; output: CatalogItemsOut };
    'invoice.quote.catalog': { input: CatalogItemListIn; output: CatalogItemsOut };
  }
}
