// The card of Customers a document's customer is (INVOICE-F41), found with the reads the customer search uses: the list
// searched by the tax ID, then by the name, and the whole card of the only one that fits. None or two that fit, nobody
// allowed to see customers, or Customers that cannot be read: no card, and the sheet keeps the document's name.
import { useLiveClient } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';

import { type CustomerSnapshot, snapshotOf } from '../../../customer/frontend/components/CustomerSearch.vue';
import { fitting, searchTerms, type WantedCustomer } from '../lib/customerMatch';
import { useLocale } from './useT';

export function useCustomerMatch() {
  const client = useLiveClient();
  const session = useSession();
  const locale = useLocale();

  /** The id of the only card that fits, by the first search that finds any. */
  async function onlyFitting(wanted: WantedCustomer): Promise<string | null> {
    for (const search of searchTerms(wanted)) {
      const found = fitting((await client.api.call('customer.customer.list', { search })).rows, wanted);
      if (found.length) return found.length === 1 ? found[0].id : null;
    }
    return null;
  }

  async function find(wanted: WantedCustomer): Promise<CustomerSnapshot | null> {
    if (!session.can('customer.view')) return null;
    try {
      const id = await onlyFitting(wanted);
      return id ? snapshotOf(await client.api.call('customer.customer.detail', { id }), locale.value) : null;
    } catch {
      // Customers off or down: the sheet writes the document's name, as when no card fits.
      return null;
    }
  }

  return { find };
}
