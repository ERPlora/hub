import type { RuleOut } from '../../../../frontend/generated/operation-types/tax';

/** A root rule of Spain at 10 % for restaurant food since 2012, as `tax.rule.list` answers it, with what `over` changes. */
export const ruleRow = (over: Partial<RuleOut> = {}): RuleOut => ({
  id: 'r1',
  country_code: 'ES',
  region_code: null,
  tax_category_key: 'restaurant.food',
  tax_category_name: 'Restaurant — food',
  rate_pct: '10.00',
  tax_type: 'vat',
  operation_class: 'subject',
  exempt_reason: null,
  regime_key: null,
  parent_id: null,
  component_label: null,
  component: null,
  valid_from: '2012-09-01',
  valid_to: null,
  is_active: true,
  updated_at: '2026-10-13T10:00:00Z',
  ...over,
});
