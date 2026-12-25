// Whether whoever is signed in may deliver and invoice an order (SALES_ORDER-F06): what its operation checks, managing
// the orders and, for the invoice it issues, Invoicing's permission to issue invoices.
import { useSession } from '@erplora/ui/shell';
import { computed, type ComputedRef } from 'vue';

export function useMayDeliver(): ComputedRef<boolean> {
  const session = useSession();
  return computed(() => session.can('sales_order.manage') && session.can('invoice.add_invoice'));
}
