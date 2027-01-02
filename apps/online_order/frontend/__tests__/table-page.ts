// Test data of the table's page, shared by its components' tests: the visitor without a session, the business's money,
// a dish's group of sauces as `online_order.public.options` answers it, an order the phone sent, and what a person reads
// in an element.
import type { SessionMe } from '@erplora/ui/shell';

import type { OptionGroupOut, PublicOrderOut } from '../../../../frontend/generated/operation-types/online_order';

export const VISITOR: SessionMe = { user: null, permissions: [], menu: [], apps: [], language: 'en' };
export const MONEY = { currency: 'EUR', decimals: 2 };
export const SAUCES: OptionGroupOut = {
  id: 'g1',
  name: 'Sauces',
  min_choices: 0,
  max_choices: 2,
  allow_repeat: false,
  options: [
    { id: 'o1', name: 'Aioli', price_delta: 50, allergens: ['egg'] },
    { id: 'o2', name: 'Brava', price_delta: 0, allergens: [] },
  ],
};

/** An order the phone sent from its table, still pending: two croquettes with aioli and a note. */
export const CROQUETTES_SENT: PublicOrderOut = {
  id: 'order-1',
  status: 'pending',
  lines: [{ name: 'Croquettes', quantity: '2.000', unit: 'ud', picks: ['Aioli'], notes: 'No salt' }],
  total: 1600,
  created_at: '2026-12-02T13:05:00Z',
  channel: 'dine_in',
  time: null,
};

/** What a person reads in `el`: its texts one space apart. From its markup, because the test DOM leaves the text of
 *  an `ion-item`'s label out of the item's own `textContent`. */
export function words(el: Element): string {
  const text = el.innerHTML.replace(/<!--.*?-->/g, '').replace(/<[^>]+>/g, ' ');
  return text.replace(/&nbsp;|\u00a0/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
}
