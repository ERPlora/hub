// What a line of the order says of its discount: the percent and, while it is its Price lists rule's, the rule's name.
import { formatQuantity } from '@erplora/ui/components';

import type { DraftItem } from '../composables/useOrderDraft';

export function discountNote(item: Pick<DraftItem, 'discount' | 'typed' | 'offer'>, locale: string): string {
  if (Number(item.discount) === 0) return '';
  const percent = `−${formatQuantity(item.discount, locale)} %`;
  return item.typed || !item.offer ? percent : `${percent} · ${item.offer.rule}`;
}
