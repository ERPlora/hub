// Types of the operations on the emails of an invoice and of a quote, from apps/invoice/schemas/emails.py, written by hand as
// `./fields.ts`.
import type { MailRecipient } from '../../../../base/frontend/operations/people';
import type { InvoiceRefIn } from './fields';
import type { DocumentPdfOut } from './pdf';
import type { QuoteRefIn } from './quotes';

export interface EmailRequestIn {
  /** From ERPlora's address, one of `recipients` (without it, whoever sends it); from `send_from`, any (without it, the
   *  customer's card's). */
  to?: string;
  /** Of one email: the same on a retry, which then never sends twice. */
  attempt_key?: string;
  /** An address of the business’s own, one of `senders`; without it, ERPlora sends it on the business’s behalf. */
  send_from?: string;
}

export interface SendEmailIn extends EmailRequestIn, InvoiceRefIn {}

export interface SendQuoteEmailIn extends EmailRequestIn, QuoteRefIn {}

export interface InvoiceEmailOut {
  id: string;
  /** `null` for whoever does not see the customers' contact details; empty once they were erased. */
  to: string | null;
  status: 'queued' | 'sending' | 'sent' | 'failed';
  requested_at: string;
  sent_at: string | null;
  /** Why it was not sent; empty otherwise. */
  reason: string;
  /** Whether a copy of the PDF it carried is kept, to download as it went out. */
  copied: boolean;
  /** Why the PDF it carried has no copy although it was sent; empty otherwise. */
  copy_error: string;
}

export interface EmailCopyIn extends InvoiceRefIn {
  /** One of the emails its list gives; only one it says `copied` has a copy. */
  email_id: string;
}

export interface QuoteEmailCopyIn extends QuoteRefIn {
  /** One of the emails its list gives; only one it says `copied` has a copy. */
  email_id: string;
}

export interface EmailListOut {
  /** The email on the customer's card: `null` for whoever does not see it, empty without one. */
  customer_email: string | null;
  /** The newest first. */
  emails: InvoiceEmailOut[];
  /** The business’s own addresses the reader may send it from; none: only ERPlora’s. */
  senders: string[];
  /** Whom the reader may send it to from ERPlora’s address: themselves first, then the business’s people they may see. */
  recipients: MailRecipient[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'invoice.email.list': { input: InvoiceRefIn; output: EmailListOut };
    'invoice.email.send': { input: SendEmailIn; output: InvoiceEmailOut };
    'invoice.email.copy': { input: EmailCopyIn; output: DocumentPdfOut };
    'invoice.quote_email.list': { input: QuoteRefIn; output: EmailListOut };
    'invoice.quote_email.send': { input: SendQuoteEmailIn; output: InvoiceEmailOut };
    'invoice.quote_email.copy': { input: QuoteEmailCopyIn; output: DocumentPdfOut };
  }
}
