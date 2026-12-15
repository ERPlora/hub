// The picker of a ticket made by hand: the products of Inventory (a `requires`), searched on the server by
// Inventory's own operation as the person types. The first 20 that match; the SKU of a product as its hint.
import type { ComboOption, ComboSearch } from '@erplora/ui/components';
import type { LiveClient } from '@erplora/ui/sdk';

const FIRST = 20;

export function searchProducts(client: LiveClient): ComboSearch {
  return async (query: string): Promise<ComboOption[]> => {
    const text = query.trim();
    const answer = await client.api.call('inventory.product.list', { ...(text ? { search: text } : {}), limit: FIRST });
    return answer.rows.map((product) => ({ id: product.id, label: product.name, hint: product.sku }));
  };
}
