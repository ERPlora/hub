// Types of apps/online_order/schemas/public_cancel.py for the SDK: a table's customer cancelling, from its page, an order
// nobody of the staff has decided yet.

export interface PublicCancelIn {
  code: string;
  id: string;
}

export interface PublicCancelledOut {
  id: string;
  status: 'cancelled';
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'online_order.public.cancel': { input: PublicCancelIn; output: PublicCancelledOut };
  }
}
