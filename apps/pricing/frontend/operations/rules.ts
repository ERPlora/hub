// Types of apps/pricing/schemas/rules.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { CodedDeletedOut, PageIn, RuleType, SortDir, Status } from './fields';

export type RuleScope = 'all' | 'products' | 'services' | 'category' | 'product' | 'service';

export interface Tier {
  min_quantity: string;
  percent: string;
}

export interface RuleListIn extends PageIn {
  search?: string;
  code?: string;
  name?: string;
  rule_type?: RuleType;
  applies_to?: RuleScope;
  customer_group_id?: string;
  status?: Status;
  sort?: 'code' | 'name' | 'rule_type' | 'priority';
  dir?: SortDir;
}

export interface RuleRefIn {
  id?: string;
  rule?: string;
}

export interface RuleFields {
  percent?: string | null;
  amount?: number | null;
  buy_quantity?: number | null;
  get_quantity?: number | null;
  tiers?: Tier[];
  applies_to?: RuleScope;
  category_id?: string | null;
  product_id?: string | null;
  service_id?: string | null;
  customer_group_id?: string | null;
  min_quantity?: string | null;
  valid_from?: string | null;
  valid_until?: string | null;
  priority?: number;
}

export interface RuleIn extends RuleFields {
  code: string;
  name: string;
  rule_type: RuleType;
}

export interface RulePatchIn extends RuleRefIn, RuleFields {
  code?: string;
  name?: string;
  rule_type?: RuleType;
}

export interface RuleOut {
  id: string;
  code: string;
  name: string;
  rule_type: RuleType;
  percent: string | null;
  amount: number | null;
  /** The currency `amount` is in (ISO 4217): the business's; a rule belongs to no list. */
  currency: string;
  buy_quantity: number | null;
  get_quantity: number | null;
  tiers: Tier[];
  /** What it takes off, in words («10%», «Buy 2, get 1»). */
  value: string;
  applies_to: RuleScope;
  /** What it applies to, in the reader's words: its scope, or its target's name, with its customer group after it. */
  applies_to_label: string;
  category_id: string | null;
  category_name: string | null;
  product_id: string | null;
  product_name: string | null;
  service_id: string | null;
  service_name: string | null;
  /** Inventory deleted its category or product: it no longer applies to anything. */
  target_deleted: boolean;
  customer_group_id: string | null;
  customer_group_name: string | null;
  min_quantity: string | null;
  valid_from: string | null;
  valid_until: string | null;
  /** The days it applies, in words. */
  validity: string;
  priority: number;
  is_active: boolean;
  updated_at: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'pricing.rule.list': { input: RuleListIn; output: Page<RuleOut> };
    'pricing.rule.get': { input: RuleRefIn; output: RuleOut };
    'pricing.rule.create': { input: RuleIn; output: RuleOut };
    'pricing.rule.update': { input: RulePatchIn; output: RuleOut };
    'pricing.rule.deactivate': { input: RuleRefIn; output: RuleOut };
    'pricing.rule.activate': { input: RuleRefIn; output: RuleOut };
    'pricing.rule.delete': { input: RuleRefIn; output: CodedDeletedOut };
  }
}
