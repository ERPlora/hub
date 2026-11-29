// Types of apps/pricing/schemas/catalog.py for the SDK; what they follow, in ./fields.d.ts.

/** One service, category or customer group a price list, a price or a rule points at, by its id: exactly one. */
export interface CatalogRefIn {
  service_id?: string;
  category_id?: string;
  customer_group_id?: string;
}

export interface CatalogRecordOut {
  id: string;
  name: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'pricing.catalog.get': { input: CatalogRefIn; output: CatalogRecordOut };
  }
}
