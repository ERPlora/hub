// Types of apps/tax/schemas/rules.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { OperationClass, PageIn, SortDir, StatusFilter, TaxType } from './fields';

export interface RuleListIn extends PageIn {
  search?: string;
  country_code?: string;
  /** Part of the region. */
  region_code?: string;
  tax_category_key?: string;
  tax_type?: TaxType;
  operation_class?: OperationClass;
  regime_key?: string;
  parent_id?: string;
  rate_min?: string | number;
  rate_max?: string | number;
  status?: StatusFilter;
  sort?:
    | 'tax_category_key'
    | 'country_code'
    | 'region_code'
    | 'rate_pct'
    | 'tax_type'
    | 'valid_from'
    | 'valid_to'
    | 'is_active'
    | 'operation_class'
    | 'regime_key'
    | 'id';
  dir?: SortDir;
}

/** The slot of a new component: the server says which roots it may hang from. */
export interface RuleParentIn extends PageIn {
  country_code: string;
  region_code?: string;
  tax_category_key: string;
  /** At 0 a root that charges no tax takes the component too. */
  rate_pct?: string | number;
}

export interface RuleCountriesIn {
  status?: StatusFilter;
}

export interface RuleCountriesOut {
  countries: string[];
}

export interface RuleStatusIn {
  country_code?: string;
}

/** A root rule's fields (`RuleFields`): what the batch takes, one each. */
export interface RuleFieldsIn {
  country_code: string;
  region_code?: string;
  /** Its key, its name or an alias. */
  tax_category_key: string;
  operation_class?: OperationClass;
  rate_pct: string | number;
  tax_type?: TaxType;
  exempt_reason?: string;
  regime_key?: string;
  valid_from?: string;
  valid_to?: string;
}

export interface RuleIn extends RuleFieldsIn {
  /** The root rule this one is a component of. */
  parent_id?: string;
  component_label?: string;
}

export interface RuleBulkIn {
  rules: RuleFieldsIn[];
}

/** Which rule: its `id`, or its country, region and category. */
export interface RuleRefIn {
  id?: string;
  country_code?: string;
  region_code?: string;
  tax_category_key?: string;
}

export interface RuleEndIn extends RuleRefIn {
  /** The last day the rule applies (inclusive). */
  valid_to: string;
}

export interface RuleOut {
  id: string;
  country_code: string;
  region_code: string | null;
  tax_category_key: string;
  tax_category_name: string;
  rate_pct: string;
  tax_type: TaxType;
  operation_class: OperationClass;
  exempt_reason: string | null;
  regime_key: string | null;
  parent_id: string | null;
  component_label: string | null;
  /** A component's label, under its root; empty on a root rule. */
  component: string | null;
  valid_from: string | null;
  valid_to: string | null;
  is_active: boolean;
  updated_at: string;
}

export interface RuleBulkOut {
  rules: RuleOut[];
}

export interface RuleStatusOut {
  /** The country counted: the one asked, or the business's. */
  country_code: string;
  matching_rules: number;
  configured: boolean;
  /** Whether Taxes brings that country's rules ready (only Spain's, TAX-F16). */
  factory_rules: boolean;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'tax.rule.list': { input: RuleListIn; output: Page<RuleOut> };
    'tax.rule.status': { input: RuleStatusIn; output: RuleStatusOut };
    'tax.rule.parent_candidates': { input: RuleParentIn; output: Page<RuleOut> };
    'tax.rule.countries': { input: RuleCountriesIn; output: RuleCountriesOut };
    'tax.rule.create': { input: RuleIn; output: RuleOut };
    'tax.rule.bulk_create': { input: RuleBulkIn; output: RuleBulkOut };
    'tax.rule.end': { input: RuleEndIn; output: RuleOut };
    'tax.rule.deactivate': { input: RuleRefIn; output: RuleOut };
    'tax.rule.activate': { input: RuleRefIn; output: RuleOut };
  }
}
