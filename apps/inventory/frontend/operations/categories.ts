// Types of apps/inventory/schemas/categories.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { CategoryRefIn, DeletedOut, PageIn, Sorted } from './fields';

export interface CategoryFiltersIn {
  search?: string;
  name?: string;
  slug?: string;
  icon?: string;
  color?: string;
  product_count_min?: number;
  product_count_max?: number;
  sort?: Sorted<'name' | 'slug' | 'icon' | 'color' | 'product_count' | 'order'>;
}

export interface CategoryListIn extends PageIn, CategoryFiltersIn {
  /** Only these categories, by id (to name the categories of a product); at most 100. */
  ids?: string[];
}

export interface CategoryIn {
  name: string;
  slug?: string;
  description?: string;
  icon?: string;
  color?: string;
  order?: number;
  tax_category_key?: string | null;
}

/** `attempt_key`: the same on a retry, which answers with the category the first try made. */
export interface CategoryCreateIn extends CategoryIn {
  attempt_key?: string;
}

/** Only the fields sent change; `tax_category_key: ""` clears it. */
export interface CategoryPatchIn extends CategoryRefIn {
  name?: string;
  slug?: string;
  description?: string;
  icon?: string;
  color?: string;
  order?: number;
  tax_category_key?: string;
}

export interface CategoryOut {
  id: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  color: string;
  order: number;
  tax_category_id: string | null;
  tax_category_key: string | null;
  /** Active products in it. */
  product_count: number;
}

/** Every category of the business, by id or name, in the new order (the whole strip at once). */
export interface CategoryReorderIn {
  categories: CategoryRefIn[];
}

export interface CategoryReorderOut {
  categories: CategoryOut[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'inventory.category.list': { input: CategoryListIn; output: Page<CategoryOut> };
    'inventory.category.get': { input: CategoryRefIn; output: CategoryOut };
    'inventory.category.create': { input: CategoryCreateIn; output: CategoryOut };
    'inventory.category.update': { input: CategoryPatchIn; output: CategoryOut };
    'inventory.category.delete': { input: CategoryRefIn; output: DeletedOut };
    'inventory.category.reorder': { input: CategoryReorderIn; output: CategoryReorderOut };
  }
}
