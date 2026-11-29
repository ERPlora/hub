// Types of apps/cash_register/schemas/currency.py for the SDK; what they follow, in ./fields.d.ts.
import type { EmptyIn } from './fields';

export interface CurrencyOut {
  currency: string;
  decimals: number;
  bills: string[];
  coins: string[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'cash_register.currency.get': { input: EmptyIn; output: CurrencyOut };
  }
}
