// Types of apps/tax/schemas/categories.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { OperationClass, PageIn, SortDir, StatusFilter } from './fields';

export interface CategoryListIn extends PageIn {
  search?: string;
  key?: string;
  name?: string;
  display_name?: string;
  display_description?: string;
  is_system?: boolean;
  /** The active ones unless asked otherwise. */
  status?: StatusFilter;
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

/** A category by its key, its name or an alias. */
export interface CategoryRefIn {
  /** Its key, its name or an alias. */
  tax_category_key: string;
}

/** A category of the business's own, corrected: what is left out stays as it is. */
export interface CategoryRenameIn extends CategoryRefIn {
  name?: string;
  description?: string;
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
  /** What it charges today as its list says it: its rate, or the qualification of one that charges no tax; `''`
   *  without a rule. */
  rate_label: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'tax.category.list': { input: CategoryListIn; output: Page<CategoryRowOut> };
    'tax.category.get': { input: CategoryGetIn; output: CategoryOut & { label: string } };
    'tax.category.create': { input: CategoryIn; output: CategoryOut };
    'tax.category.rename': { input: CategoryRenameIn; output: CategoryOut };
    'tax.category.deactivate': { input: CategoryRefIn; output: CategoryOut };
    'tax.category.activate': { input: CategoryRefIn; output: CategoryOut };
  }
}
