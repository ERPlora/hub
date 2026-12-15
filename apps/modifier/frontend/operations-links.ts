// Types of what the group form reads and sends for «Applies to», beside `operations.ts`: from
// apps/modifier/schemas/links.py, written by hand as that file.

export interface LinkCatalogIn {
  /** The group whose links are marked; without it, nothing is marked. */
  group_id?: string;
}

export interface CatalogEntryOut {
  id: string;
  name: string;
  linked: boolean;
}

/** Two products may share a name, never a SKU. */
export interface CatalogProductOut extends CatalogEntryOut {
  sku: string;
}

/** Inventory's categories and products that are not deleted, by name. */
export interface LinkCatalogOut {
  categories: CatalogEntryOut[];
  products: CatalogProductOut[];
}

/** Everything the group (by its id, or its name) applies to: what it applies to now and is left out stops carrying it. */
export interface LinkReplaceIn {
  group_id?: string;
  group?: string;
  category_ids?: string[];
  product_ids?: string[];
}
