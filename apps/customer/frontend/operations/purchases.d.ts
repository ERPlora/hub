// Types of apps/customer/schemas/purchases.py for the SDK; what they follow, in ./fields.d.ts.
import type { CustomerOfIn, CustomerPageOf, PageIn } from './fields';

export interface PurchaseRow {
  id: string;
  customer_id: string;
  sale_id: string | null;
  /** In cents; negative on a refund line (CUSTOMER-F22). */
  amount: number;
  currency: string;
  /** The decimals of its currency as the server counts them (0 in JPY); `null` without a currency. */
  currency_decimals: number | null;
  status: 'confirmed' | 'voided' | 'refunded';
  recorded_at: string;
  voided_at: string | null;
  void_reason: string;
}

export interface DivergenceRow {
  id: string;
  name: string;
  total_purchases: number;
  total_spent: number;
  ledger_purchases: number;
  ledger_spent: number;
}

export interface PurchaseListIn extends CustomerOfIn, PageIn {
  search?: string;
  status?: 'confirmed' | 'voided' | 'refunded';
  recorded_from?: string;
  recorded_to?: string;
  sort?: 'recorded_at' | 'amount' | 'status';
  descending?: boolean;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'customer.purchase.list': { input: PurchaseListIn; output: CustomerPageOf<PurchaseRow> };
    'customer.purchase.divergences': {
      input: PageIn & { search?: string };
      output: CustomerPageOf<DivergenceRow>;
    };
  }
}
