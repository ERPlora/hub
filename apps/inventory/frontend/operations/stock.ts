// Types of apps/inventory/schemas/stock.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { DecimalIn, NoInput, PageIn, Sorted } from './fields';
import type { ProductOut, ProductsOut } from './products';

export interface LowStockListIn extends PageIn {
  search?: string;
  sku?: string;
  stock_min?: DecimalIn;
  stock_max?: DecimalIn;
  sort?: Sorted<'name' | 'sku' | 'stock' | 'low_stock_threshold'>;
}

export interface ReceiveLineIn {
  product_id?: string;
  product?: string;
  qty: DecimalIn;
  /** `null` keeps the cost the product had. */
  unit_cost?: number | null;
}

/** `attempt_key`: the same on a retry, which moves no more stock (also in `WriteOffIn`). */
export interface ReceiveIn {
  items: ReceiveLineIn[];
  reference?: string;
  attempt_key?: string;
}

export interface CountIn {
  product_id?: string;
  product?: string;
  stock: DecimalIn;
  reason: string;
}

export interface WriteOffIn {
  product_id?: string;
  product?: string;
  qty: DecimalIn;
  reason: string;
  attempt_key?: string;
}

export interface LowStockOut
  extends Pick<ProductOut, 'id' | 'name' | 'sku' | 'stock' | 'low_stock_threshold' | 'unit' | 'price_quantity' | 'pricing_unit'> {
  is_sold_out: boolean;
}

export interface SummaryOut {
  products_tracked: number;
  products_in_stock: number;
  products_out_of_stock: number;
  products_low_stock: number;
  products_without_cost: number;
  /** Σ cost × stock of the ones in stock, in cents; null for whoever does not see the costs. */
  stock_value: number | null;
  active_products: number;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'inventory.product.list_low_stock': { input: LowStockListIn; output: Page<LowStockOut> };
    'inventory.stock.get_summary': { input: NoInput; output: SummaryOut };
    'inventory.stock.receive': { input: ReceiveIn; output: ProductsOut };
    'inventory.stock.count': { input: CountIn; output: ProductOut };
    'inventory.stock.write_off': { input: WriteOffIn; output: ProductOut };
  }
}
