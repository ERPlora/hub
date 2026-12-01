// Types of apps/tax/schemas/categories.py for the SDK; what they follow, in ./fields.d.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { OperationClass, PageIn, SortDir } from './fields';

export interface CategoryListIn extends PageIn {
  search?: string;
  key?: string;
  name?: string;
  display_name?: string;
  display_description?: string;
  is_system?: boolean;
  sort?: 'key' | 'name' | 'display_name' | 'display_description' | 'is_system' | 'is_active' | 'id';
  dir?: SortDir;
  /** Where the rate column is read; Spain by default. */
  country_code?: string;
  region_code?: string;
}

export interface CategoryGetIn {
  key: string;
}

export interface CategoryIn {
  key: string;
  name: string;
  description?: string;
  is_system?: boolean;
}

export interface CategoryOut {
  id: string;
  key: string;
  name: string;
  description: string;
  display_name: string;
  display_description: string;
  is_system: boolean;
  is_active: boolean;
}

export interface CategoryRowOut extends CategoryOut {
  /** The rate in force today where asked, components included; `null` without a rule. */
  rate_pct: string | null;
  operation_class: OperationClass | null;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'tax.category.list': { input: CategoryListIn; output: Page<CategoryRowOut> };
    'tax.category.get': { input: CategoryGetIn; output: CategoryOut & { label: string } };
    'tax.category.create': { input: CategoryIn; output: CategoryOut };
  }
}
