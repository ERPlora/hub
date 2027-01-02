// What a list's row paints: a customer group's name (or «Deleted group» when Customers deleted it), and the tax basis
// of a list, where an empty one follows the business and says so; and the record a discount rule's scope names.
import type { RuleOut, RuleScope } from '../operations/rules';

type Translate = (key: string, named?: Record<string, unknown>) => string;

/** A customer group's name; «Deleted group» when Customers no longer has it; «—» for none. */
export function groupName(id: string | null, name: string | null, t: Translate): string {
  if (name) return name;
  return id ? t('pricing.deletedGroup') : t('pricing.none');
}

/** «Tax included», «Tax excluded», or «Business default» for an empty one. */
export function taxBasisLabel(value: boolean | null, t: Translate): string {
  if (value === null) return t('pricing.taxBasis.business');
  return t(value ? 'pricing.taxBasis.included' : 'pricing.taxBasis.excluded');
}

/** The scopes that name one record, and the field of its id. */
export const TARGETS: Partial<Record<RuleScope, 'category_id' | 'product_id' | 'service_id'>> = {
  category: 'category_id',
  product: 'product_id',
  service: 'service_id',
};

/** The record a rule's scope names, as a picker holds it (its name, «—» without one); none for a scope that names none. */
export function targetOf(rule: RuleOut, t: Translate): { id: string; label: string } | null {
  const named: Partial<Record<RuleScope, [string | null, string | null]>> = {
    category: [rule.category_id, rule.category_name],
    product: [rule.product_id, rule.product_name],
    service: [rule.service_id, rule.service_name],
  };
  const [id, name] = named[rule.applies_to] ?? [null, null];
  return id ? { id, label: name ?? t('pricing.none') } : null;
}
