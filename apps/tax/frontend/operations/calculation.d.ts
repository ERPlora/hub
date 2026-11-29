// Types of apps/tax/schemas/calculation.py for the SDK; what they follow, in ./fields.d.ts.
import type { OperationClass } from './fields';

export interface CalculateIn {
  /** Whole cents. */
  amount: number;
  tax_category_key: string;
  /** Empty: the business's country and region (TAX-F11). */
  country_code?: string;
  region_code?: string;
  date?: string;
  tax_included?: boolean;
  allow_missing_rate?: boolean;
}

export interface ComponentOut {
  rule_id: string;
  label: string;
  tax_type: string;
  rate_pct: string;
  base: number;
  tax: number;
}

export interface CalculationOut {
  base: number;
  tax: number;
  total: number;
  tax_category_key: string;
  tax_rate_pct: string;
  tax_country_code: string;
  tax_region_code: string | null;
  tax_rule_id: string | null;
  tax_kind: string;
  tax_operation_class: OperationClass;
  tax_regime_key: string;
  tax_exempt_reason: string;
  tax_included: boolean;
  source: 'rule' | 'fallback_zero';
  date: string;
  components: ComponentOut[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'tax.rate.calculate': { input: CalculateIn; output: CalculationOut };
  }
}
