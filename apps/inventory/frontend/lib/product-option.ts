// A product of Inventory as another app's picker offers it (a menu's choices, a price list's product).
import type { ComboOption } from '@erplora/ui/components';

import type { ProductOut } from '../../../../frontend/generated/operation-types/inventory';
import { formatMoney, type Money, perUnitPrice } from './format';

export type OfferedProduct = Pick<ProductOut, 'id' | 'name' | 'sku' | 'price' | 'price_quantity' | 'pricing_unit'>;

/** The option of `product`: by id, named, with its SKU and its price in `money` as hint («GAM · 32,00 € / kg»). */
export function productOption(product: OfferedProduct, locale: string, money?: Money): ComboOption {
  const price = perUnitPrice(formatMoney(product.price, locale, money), product, locale);
  return { id: product.id, label: product.name, hint: `${product.sku} · ${price}` };
}
