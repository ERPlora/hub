// The emails of an open invoice or quote (INVOICE-F26, F34), followed live: the address «Send by email» proposes, the
// business's own it may leave from and the people it may go to from ERPlora's, each email as a fact of the page and the last one while it did not leave. An email
// that kept the PDF it carried downloads it from its line, and one that left without it says why there (INVOICE-F43).
import { formatDateTime } from '@erplora/ui/components';
import { useLive, useLiveClient } from '@erplora/ui/sdk';
import { computed, type ComputedRef } from 'vue';

import { type ServerFile, useFileDownload } from '../../../../base/frontend/lib/server-file';
import type { MailRecipient } from '../../../../base/frontend/components/MailRecipientSelect.vue';
import type { DocumentFact, FactAction } from '../components/DocumentFacts.vue';
import { type DocumentKind, emailLine, emailWords, lastFailure } from '../lib/emails';
import type { EmailListOut, InvoiceEmailOut } from '../../../../frontend/generated/operation-types/invoice';
import { useLocale, useT } from './useT';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';

export interface DocumentEmails {
  /** The email on the customer's card; empty without one or for whoever does not see it. */
  proposed: ComputedRef<string>;
  /** The business's own addresses «Send by email» may leave from; none: only ERPlora's. */
  senders: ComputedRef<string[]>;
  /** Whom it may go to from ERPlora's address: the reader first; null until they come. */
  recipients: ComputedRef<MailRecipient[] | null>;
  fact: ComputedRef<DocumentFact | null>;
  unsent: ComputedRef<InvoiceEmailOut | null>;
}

function follow(kind: DocumentKind, id: () => string) {
  return kind === 'quote'
    ? useLive('invoice.quote_email.list', () => ({ quote_id: id() }))
    : useLive('invoice.email.list', () => ({ invoice_id: id() }));
}

/** The download of the PDF each email kept, by the document's own operation. */
function useCopies(kind: DocumentKind, id: () => string): (email: InvoiceEmailOut) => FactAction {
  const t = useT();
  const client = useLiveClient();
  const file = useFileDownload('invoice.email.copyFailed');
  const copy = (email: InvoiceEmailOut): Promise<ServerFile> =>
    kind === 'quote'
      ? client.api.call('invoice.quote_email.copy', { quote_id: id(), email_id: email.id })
      : client.api.call('invoice.email.copy', { invoice_id: id(), email_id: email.id });
  return (email) => ({
    icon: 'ion:download-outline',
    label: t('invoice.email.copy'),
    disabled: file.preparing.value,
    press: () => void file.download(() => copy(email)),
  });
}

export function useDocumentEmails(kind: DocumentKind, id: () => string): DocumentEmails {
  const t = useT();
  const words = emailWords(t, kind);
  const locale = useLocale();
  const zone = useBusinessZone();
  const download = useCopies(kind, id);
  const { data } = follow(kind, id);
  const list = computed<EmailListOut | undefined>(() => data.value ?? undefined);
  const emails = computed(() => list.value?.emails ?? []);
  return {
    proposed: computed(() => list.value?.customer_email ?? ''),
    senders: computed(() => list.value?.senders ?? []),
    recipients: computed(() => list.value?.recipients ?? null),
    fact: computed(() => {
      if (!emails.value.length) return null;
      const when = (moment: string) => formatDateTime(moment, locale.value, { timeZone: zone.value });
      const value = emails.value.map((email) => ({
        text: emailLine(email, words, when),
        note: email.copy_error,
        action: email.copied ? download(email) : undefined,
      }));
      return { key: 'emailed', label: t('invoice.detail.fields.emailed'), value };
    }),
    unsent: computed(() => lastFailure(emails.value)),
  };
}
