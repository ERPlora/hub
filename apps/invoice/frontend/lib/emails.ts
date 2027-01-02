// What the page of an invoice or of a quote says of each of its emails (INVOICE-F26, F34).
import type { InvoiceEmailOut } from '../../../../frontend/generated/operation-types/invoice';

type Translate = (key: string, values?: Record<string, string>) => string;

/** The documents that are emailed: each says it with its own words (a quote is «enviado», an invoice «enviada»). */
export type DocumentKind = 'invoice' | 'quote';

const EMAIL_TEXTS: Readonly<Record<DocumentKind, string>> = { invoice: 'invoice.email', quote: 'invoice.quotes.email' };

/** The words of the emails of a `kind` of document, by their key (`sentTo`, `unsent`…). */
export function emailWords(t: Translate, kind: DocumentKind): Translate {
  return (key, values) => t(`${EMAIL_TEXTS[kind]}.${key}`, values);
}

/** «Sent to ana@example.com on …», «Sending to …» or «Not sent to …», without the address where there is none. */
export function emailLine(email: InvoiceEmailOut, words: Translate, when: (moment: string) => string): string {
  const to = email.to ? { to: email.to } : undefined;
  if (email.status === 'failed') return to ? words('notSentTo', to) : words('notSent');
  if (email.status !== 'sent' || !email.sent_at) return to ? words('sendingTo', to) : words('sending');
  const date = when(email.sent_at);
  return to ? words('sentTo', { ...to, date }) : words('sent', { date });
}

/** The newest email, when it did not leave. */
export function lastFailure(emails: readonly InvoiceEmailOut[]): InvoiceEmailOut | null {
  return emails[0]?.status === 'failed' ? emails[0] : null;
}
