// The payment details as apps/invoice/schemas/payment_details.py takes and sends them, written by hand as
// `operations/fields.d.ts`.
import type { IssuerOut } from './operations/issuer';

/** What is saved of the business's payment details, or what a manual invoice says of its own: left out, as it is (the
 *  business's, on an invoice); empty, none. */
export interface PaymentDetailsIn {
  payment_method?: string;
  payment_iban?: string;
}

/** How it is paid: a short text and the IBAN in groups of four; empty when it says none. */
export interface PaymentDetailsOut {
  payment_method: string;
  payment_iban: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'invoice.payment_details.update': { input: PaymentDetailsIn; output: IssuerOut };
  }
}
