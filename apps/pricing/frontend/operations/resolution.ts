// Types of apps/pricing/schemas/resolution.py for the SDK, the price of a line; what they follow, in ./fields.ts.
import type { Kind, RuleType } from './fields';

export interface ResolveIn {
  product_id?: string;
  product?: string;
  service_id?: string;
  service?: string;
  customer_id?: string;
  customer?: string;
  quantity?: string;
  /** Whether the sale's prices carry the tax (true by default): only lists of that basis compete. */
  tax_included?: boolean;
  when?: string;
  price_list_id?: string;
  price_list?: string;
}

export interface ResolveOut {
  kind: Kind;
  product_id: string | null;
  service_id: string | null;
  name: string;
  quantity: string;
  date: string;
  base_price: number;
  unit_price: number;
  price_list_id: string | null;
  price_list_code: string | null;
  price_list_name: string | null;
  tax_included: boolean | null;
  currency: string;
  line_amount: number;
  discount: number;
  rule_id: string | null;
  rule_code: string | null;
  rule_name: string | null;
  rule_type: RuleType | null;
  /** The percent written in that rule, or in its tier; `null` without one or for a rule that is not a percent. */
  rule_percent: string | null;
  total: number;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'pricing.price.resolve': { input: ResolveIn; output: ResolveOut };
  }
}
