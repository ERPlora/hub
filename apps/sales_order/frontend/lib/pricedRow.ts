import type { ProductRow } from '../../../../frontend/generated/operation-types/sales_order';

/** A row that can be ordered: priced for the customer, with its tax rule in place. */
export type PricedRow = ProductRow & { price: number; tax_rate: string; surcharge_rate: string };

export const isPriced = (row: ProductRow): row is PricedRow => row.price !== null && row.tax_rate !== null && row.surcharge_rate !== null;
