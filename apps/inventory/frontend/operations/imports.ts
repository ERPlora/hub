// Types of apps/inventory/schemas/imports.py for the SDK; what they follow, in ./fields.ts.
import type { CustomFieldValueIn } from '../../../../base/frontend/operations/custom_fields';
import type { ImportStatus } from './fields';

/** One CSV row, its columns mapped to our fields, each cell as written in the file. */
export interface ProductImportRowIn {
  line: number;
  name?: string;
  sku?: string;
  price?: string;
  cost?: string;
  stock?: string;
  low_stock_threshold?: string;
  ean13?: string;
  description?: string;
  allergens?: string;
  unit?: string;
  tax_category_key?: string;
  /** What the row says of the business's own fields. */
  field_values?: CustomFieldValueIn[];
}

export interface ProductImportIn {
  rows: ProductImportRowIn[];
  dry_run?: boolean;
}

export interface CategoryImportRowIn {
  line: number;
  name?: string;
  slug?: string;
  /** The file's fiscal text: a tax category's key, name or learned alias. */
  tax_category_key?: string;
}

export interface CategoryImportIn {
  rows: CategoryImportRowIn[];
}

export interface ImportRowOut {
  line: number;
  key: string;
  status: ImportStatus;
  id: string | null;
  reason: string;
}

export interface ImportReportOut {
  dry_run: boolean;
  total: number;
  ready: number;
  created: number;
  skipped: number;
  failed: number;
  rows: ImportRowOut[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'inventory.product.bulk_create': { input: ProductImportIn; output: ImportReportOut };
    'inventory.category.bulk_create': { input: CategoryImportIn; output: ImportReportOut };
  }
}
