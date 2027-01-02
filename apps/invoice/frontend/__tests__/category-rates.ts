// What a sheet is told of the tax categories of its items, for the tests of the sheets.
import type { CategoryRatesOut } from '../../../../frontend/generated/operation-types/invoice';

export const GENERIC = 'product.generic';

/** `product.generic` at `rate`, with `surcharge` when it has one. */
export const genericAt = (rate: string | null, surcharge = '0'): CategoryRatesOut => ({
  rates: [{ tax_category_key: GENERIC, tax_rate: rate, surcharge_rate: surcharge }],
});
