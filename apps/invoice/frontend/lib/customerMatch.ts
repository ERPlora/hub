// Which card of Customers is the customer a document names (INVOICE-F41): the one with its tax ID or, when either
// lacks one, with its name or company, compared without spaces, punctuation, accents or capitals.

export interface WantedCustomer {
  name: string;
  taxId: string;
}

type CardRow = { tax_id: string; name: string; company_name: string };

const taxKey = (text: string): string => text.toUpperCase().replace(/[^0-9A-Z]/g, '');
const nameKey = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');

function fits(card: CardRow, wanted: WantedCustomer): boolean {
  if (wanted.taxId && card.tax_id) return taxKey(card.tax_id) === taxKey(wanted.taxId);
  const name = nameKey(wanted.name);
  return !!name && [card.name, card.company_name].some((named) => nameKey(named) === name);
}

/** The cards of `rows` that are the customer `wanted`. */
export function fitting<T extends CardRow>(rows: readonly T[], wanted: WantedCustomer): T[] {
  return rows.filter((card) => fits(card, wanted));
}

/** What to search Customers with, in order: the tax ID as a card keeps it, then the name. */
export function searchTerms(wanted: WantedCustomer): string[] {
  return [taxKey(wanted.taxId), wanted.name.trim()].filter(Boolean);
}
