// What the rules table and a list's row paint: what a rule applies to, with its customer group after it (or «Deleted
// group» when Customers deleted it); and the tax basis of a list, where an empty one follows the business and says so.
// What a rule takes off and the days it applies come in words from the server.
import type { RuleOut } from '../operations/rules';

type Translate = (key: string, named?: Record<string, unknown>) => string;

/** The scope, or the name of its category, product or service; the customer group after it. */
export function appliesToLabel(rule: RuleOut, t: Translate): string {
  const named: Partial<Record<RuleOut['applies_to'], string | null>> = {
    category: rule.category_name,
    product: rule.product_name,
    service: rule.service_name,
  };
  const own = named[rule.applies_to] ?? t('pricing.none');
  const target =
    rule.applies_to in named
      ? rule.target_deleted
        ? t('pricing.rules.targetDeleted', { name: own })
        : own
      : t(`pricing.rules.scope.${rule.applies_to}`);
  if (!rule.customer_group_id) return target;
  return t('pricing.rules.forGroup', { target, group: groupName(rule.customer_group_id, rule.customer_group_name, t) });
}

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
