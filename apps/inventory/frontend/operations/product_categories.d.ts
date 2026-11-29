// Types of apps/inventory/schemas/product_categories.py for the SDK; what they follow, in ./fields.d.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { PageIn } from './fields';

export interface ProductCategoryListIn extends PageIn {
  search?: string;
  product_id?: string;
  category_id?: string;
}

export interface ProductCategoryIn {
  product_id?: string;
  product?: string;
  category_id?: string;
  category?: string;
}

export interface ProductCategoryOut {
  product_id: string;
  category_id: string;
}

export interface ProductCategoryLinkOut extends ProductCategoryOut {
  changed: boolean;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'inventory.product_category.list': { input: ProductCategoryListIn; output: Page<ProductCategoryOut> };
    'inventory.product_category.add': { input: ProductCategoryIn; output: ProductCategoryLinkOut };
    'inventory.product_category.remove': { input: ProductCategoryIn; output: ProductCategoryLinkOut };
  }
}
