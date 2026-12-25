// Types of apps/invoice/schemas/issuer.py for the SDK; what they follow, in ./fields.ts.
import type { IntraEuOperatorIn, IntraEuOperatorOut } from '../document-issuer';
import type { PaymentDetailsOut } from '../invoice-payment';

export type IssuerGetIn = Record<string, never>;

export interface IssuerIn extends IntraEuOperatorIn {
  legal_name: string;
  country?: string;
  tax_id: string;
  address: string;
  postal_code?: string;
  city?: string;
  province?: string;
}

export interface IssuerOut extends IntraEuOperatorOut, PaymentDetailsOut {
  configured: boolean;
  legal_name: string;
  tax_id: string;
  address: string;
  postal_code: string;
  city: string;
  province: string;
  country: string;
  address_line: string;
  source: 'manual' | 'saas';
  synced_version: number | null;
  synced_at: string | null;
  updated_at: string | null;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'invoice.issuer.get': { input: IssuerGetIn; output: IssuerOut };
    'invoice.quote.issuer': { input: IssuerGetIn; output: IssuerOut };
    'invoice.issuer.update': { input: IssuerIn; output: IssuerOut };
  }
}
