// Types of apps/service/schemas/categories.py for the SDK; what they follow, in ./fields.d.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { CategoryRefIn, DeletedOut, PageIn } from './fields';

export interface CategoryListIn extends PageIn {
  search?: string;
  parent_id?: string;
  sort?: string;
}

export interface CategoryIn {
  name: string;
  description?: string;
  parent_id?: string | null;
  parent?: string | null;
  icon?: string;
  color?: string;
  sort_order?: number;
}

/** Only the fields sent change; `parent_id: null` makes it a root category. */
export interface CategoryPatchIn extends CategoryRefIn {
  name?: string;
  description?: string;
  parent_id?: string | null;
  icon?: string;
  color?: string;
  sort_order?: number;
}

export interface CategoryOut {
  id: string;
  name: string;
  description: string;
  parent_id: string | null;
  parent_name: string | null;
  icon: string;
  color: string;
  sort_order: number;
  service_count: number;
  created_at: string;
  updated_at: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'service.category.list': { input: CategoryListIn; output: Page<CategoryOut> };
    'service.category.get': { input: CategoryRefIn; output: CategoryOut };
    'service.category.create': { input: CategoryIn; output: CategoryOut };
    'service.category.update': { input: CategoryPatchIn; output: CategoryOut };
    'service.category.delete': { input: CategoryRefIn; output: DeletedOut };
  }
}
