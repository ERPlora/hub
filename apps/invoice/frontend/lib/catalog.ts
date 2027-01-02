// The products of Inventory and the services of Services as a sheet takes them (INVOICE-F47).
import type { ComboOption } from '@erplora/ui/components';

import type { NewLine } from '../components/lines';
import type { CatalogItemOut } from '../../../../frontend/generated/operation-types/invoice';
import { formatMoney, type Money, typedRate } from './format';
import { typedPrice } from './quote';

/** How the search writes an item: in `locale`, its price in `money`, and the name of each source. */
export interface OptionWords {
  locale: string;
  money: Money;
  kinds: Record<CatalogItemOut['source'], string>;
  /** Said in the place of the price of one whose tax category has no rule. */
  noRule: string;
}

/** `item` as the search offers it: its description, with its price without tax (or that its tax rule is missing) and what it is beneath. */
export function catalogOption(item: CatalogItemOut, words: OptionWords): ComboOption {
  const price = item.unit_price === null ? words.noRule : formatMoney(item.unit_price, words.locale, words.money);
  return { id: item.id, label: item.description, hint: `${price} · ${words.kinds[item.source]}` };
}

/** `item` as an item of the sheet: one unit at its price without tax and its category's rate, naming where it comes from;
 *  `null` while its category has no rule, as its price without tax is not known. */
export function catalogLine(item: CatalogItemOut, locale: string, money: Money): NewLine | null {
  if (item.unit_price === null || item.tax_rate === null) return null;
  return {
    kind: 'item',
    description: item.description,
    quantity: '1',
    price: typedPrice(item.unit_price, locale, money),
    taxRate: typedRate(item.tax_rate, locale),
    taxCategoryKey: item.tax_category_key,
    ...(item.source === 'product' ? { productId: item.id } : { serviceId: item.id }),
  };
}
