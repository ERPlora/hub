// The emails of an open invoice or quote (INVOICE-F26, F34), followed live: the address «Send by email» proposes and the
// business's own it may leave from, each email as a fact of the page and the last one while it did not leave.
import { formatDateTime } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { computed, type ComputedRef } from 'vue';

import type { DocumentFact } from '../components/DocumentFacts.vue';
import { type DocumentKind, emailLine, emailWords, lastFailure } from '../lib/emails';
import type { EmailListOut, InvoiceEmailOut } from '../operations/emails';
import '../operations/emails';
import { useLocale, useT } from './useT';

export interface DocumentEmails {
  /** The email on the customer's card; empty without one or for whoever does not see it. */
  proposed: ComputedRef<string>;
  /** The business's own addresses «Send by email» may leave from; none: only ERPlora's. */
  senders: ComputedRef<string[]>;
  fact: ComputedRef<DocumentFact | null>;
  unsent: ComputedRef<InvoiceEmailOut | null>;
}

function follow(kind: DocumentKind, id: () => string) {
  return kind === 'quote'
    ? useLive('invoice.quote_email.list', () => ({ quote_id: id() }))
    : useLive('invoice.email.list', () => ({ invoice_id: id() }));
}

export function useDocumentEmails(kind: DocumentKind, id: () => string): DocumentEmails {
  const t = useT();
  const words = emailWords(t, kind);
  const locale = useLocale();
  const { data } = follow(kind, id);
  const list = computed<EmailListOut | undefined>(() => data.value ?? undefined);
  const emails = computed(() => list.value?.emails ?? []);
  return {
    proposed: computed(() => list.value?.customer_email ?? ''),
    senders: computed(() => list.value?.senders ?? []),
    fact: computed(() => {
      if (!emails.value.length) return null;
      const when = (moment: string) => formatDateTime(moment, locale.value);
      return { key: 'emailed', label: t('invoice.detail.fields.emailed'), value: emails.value.map((email) => emailLine(email, words, when)) };
    }),
    unsent: computed(() => lastFailure(emails.value)),
  };
}
