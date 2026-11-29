// Types of apps/tax/schemas/aliases.py for the SDK; what they follow, in ./fields.d.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { PageIn, SortDir } from './fields';

/** Where an alias comes from (`TaxAlias.Source`). */
export type AliasSource = 'shipped' | 'learned';

export interface AliasListIn extends PageIn {
  search?: string;
  alias?: string;
  tax_category_key?: string;
  source?: AliasSource;
  sort?: 'alias' | 'tax_category_key' | 'source' | 'is_active' | 'id';
  dir?: SortDir;
}

export interface AliasResolveIn {
  text: string;
}

export interface AliasIn {
  alias: string;
  /** Its key, its name or an alias. */
  tax_category_key: string;
  source?: AliasSource;
}

export interface AliasOut {
  id: string;
  alias: string;
  tax_category_key: string;
  tax_category_name: string;
  source: AliasSource;
  is_active: boolean;
}

export interface AliasResolveOut {
  text: string;
  tax_category_key: string | null;
  matched_by: 'key' | 'name' | 'alias' | null;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'tax.alias.list': { input: AliasListIn; output: Page<AliasOut> };
    'tax.alias.resolve': { input: AliasResolveIn; output: AliasResolveOut };
    'tax.alias.create': { input: AliasIn; output: AliasOut };
  }
}
