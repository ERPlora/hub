// What a list's row paints: a customer group's name (or «Deleted group» when Customers deleted it), and the tax basis
// of a list, where an empty one follows the business and says so.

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
