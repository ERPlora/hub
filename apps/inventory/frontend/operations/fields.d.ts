// Types of the inventory app's operations for the SDK (`useLive`, `useCommand`, `client.api.call`), one module per
// module of apps/inventory/schemas/; this one, of fields.py. Written by hand, as `frontend/sdk-types.ts` is, until they
// are generated from `/api/openapi.json`. Keep each in step with its schemas/ module and with
// `frontend/generated/operations.json`. One input per operation (ninja's parity): no path parameters, a product or a
// category travels in the input. Money is whole cents; quantities and other decimals are JSON strings on the way out
// («2.500») and a number or its string on the way in.

export type UnitCode = 'ud' | 'kg' | 'g' | 't' | 'l' | 'ml' | 'min' | 'h';
export type ProductType = 'physical' | 'service';
export type MovementType = 'initial' | 'reception' | 'sale' | 'void' | 'count' | 'write_off' | 'refund';
export type ProductStatus = 'active' | 'inactive' | 'needs_tax_setup' | 'sold_out';
export type ImportStatus = 'ready' | 'created' | 'skipped' | 'failed';

/** A `Decimal` on the way in: a number or its string («2.5»). */
export type DecimalIn = number | string;

export type Sorted<K extends string> = K | `-${K}`;

export interface PageIn {
  limit?: number;
  offset?: number;
}

/** A product by its id or, as a person says it, by its SKU or name. */
export interface ProductRefIn {
  id?: string;
  product?: string;
}

export interface CategoryRefIn {
  id?: string;
  category?: string;
}

export interface DeletedOut {
  id: string;
}

export type NoInput = Record<string, never>;
