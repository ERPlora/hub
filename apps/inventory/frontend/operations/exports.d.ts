// Types of apps/inventory/schemas/exports.py for the SDK; what they follow, in ./fields.d.ts.
import type { CategoryFiltersIn } from './categories';
import type { ProductFiltersIn } from './products';

export interface ExportOut {
  filename: string;
  content_type: string;
  content: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'inventory.product.export': { input: ProductFiltersIn; output: ExportOut };
    'inventory.category.export': { input: CategoryFiltersIn; output: ExportOut };
  }
}
