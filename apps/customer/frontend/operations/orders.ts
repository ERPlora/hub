// Types of apps/customer/schemas/orders.py for the SDK; what they follow, in ./fields.ts.
import type { CustomerOfIn, CustomerPageOf, PageIn } from './fields';

export interface OrderRow {
  order_id: string;
  customer_id: string;
  linked_at: string;
  /** As Sales names it; null when the reader may not read it there. */
  name: string | null;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'customer.order.list': {
      input: CustomerOfIn & PageIn & { search?: string };
      output: CustomerPageOf<OrderRow>;
    };
    'customer.order.customer': { input: { order_id: string }; output: { order_id: string; customer_id: string | null } };
    'customer.order.link': {
      input: { order_id: string; customer_id?: string | null; customer?: string | null };
      output: { order_id: string; customer_id: string | null };
    };
  }
}
