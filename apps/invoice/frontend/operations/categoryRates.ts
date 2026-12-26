// Types of apps/invoice/schemas/category_rates.py for the SDK.

export interface CategoryRatesIn {
  /** The keys of the tax categories. */
  categories?: string[];
  /** `YYYY-MM-DD`, the document's date; none is today. */
  date?: string;
}

/** What a tax category gives an item on the document's date. */
export interface CategoryRateOut {
  tax_category_key: string;
  /** Decimal string: «21.00»; null while it has no rule that day. */
  tax_rate: string | null;
  /** Its equivalence surcharge, on top of the rate; «0» without one. */
  surcharge_rate: string;
}

export interface CategoryRatesOut {
  rates: CategoryRateOut[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'invoice.invoice.category_rates': { input: CategoryRatesIn; output: CategoryRatesOut };
    'invoice.quote.category_rates': { input: CategoryRatesIn; output: CategoryRatesOut };
  }
}
