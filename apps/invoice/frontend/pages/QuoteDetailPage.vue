<script setup lang="ts">
// The open quote (INVOICE-F31, F29, F30, F33 to F35), its own page with Back to the list: «Quote <number>» with its status
// (a pending quote past its validity says «Expired»), its customer and whom it is addressed to, date, validity, when it
// was answered, its invoice once invoiced, its notes, its emails, its lines and its totals between its free blocks, the
// server's figures, followed live. While it is
// pending (expired too: a late answer still counts), whoever makes quotes changes it («Edit quote») and marks it
// accepted or rejected; each answer is asked first, because an answered quote no longer changes, and a refusal is said
// right above the buttons. Whoever sees it downloads its PDF; whoever makes quotes emails it and, once it is accepted and
// if they also issue invoices, converts it into an invoice, whose page then opens.
import { formatDateTime, InlineFeedback, useConfirm } from '@erplora/ui/components';
import { useCommand, useLive, useLiveClient } from '@erplora/ui/sdk';
import { AppPage, HubIcon, toastSuccess, useSession } from '@erplora/ui/shell';
import { IonButton, IonSpinner } from '@ionic/vue';
import { computed, shallowRef } from 'vue';
import { useRouter } from 'vue-router';

import { useTaxKind } from '../../../tax/frontend/composables/useTaxName';
import ExportButton from '../../../../base/frontend/components/ExportButton.vue';
import DocumentBlocks from '../components/DocumentBlocks.vue';
import DocumentFacts from '../components/DocumentFacts.vue';
import DocumentSheet from '../components/DocumentSheet.vue';
import InvoiceLinesTable from '../components/InvoiceLinesTable.vue';
import InvoiceTotals from '../components/InvoiceTotals.vue';
import PageNotices, { blockingError } from '../components/PageNotices.vue';
import QuoteConvertModal from '../components/QuoteConvertModal.vue';
import QuoteFormModal from '../components/QuoteFormModal.vue';
import SendEmailModal from '../components/SendEmailModal.vue';
import { useDocumentEmails } from '../composables/useDocumentEmails';
import { useLocale, useT } from '../composables/useT';
import { downloadable } from '../lib/files';
import { formatDate, moneyOf } from '../lib/format';
import { quoteStatus, quoteTone } from '../lib/quote';
import { refusal } from '../lib/refusal';
import { contactFacts, splitBlocks } from '../lib/sheet';
import type { QuoteOut } from '../operations/quotes';

const props = defineProps<{ id: string }>();

const router = useRouter();
const client = useLiveClient();
const session = useSession();
const canAdd = computed(() => session.can('invoice.add_quote'));
const canInvoice = computed(() => canAdd.value && session.can('invoice.add_invoice'));
const t = useT();
const locale = useLocale();
const { confirm } = useConfirm();
/** The tax its rates are declared with: the business territory's, as in the window that made it. */
const tax = useTaxKind();

const { data: quote, status, error } = useLive('invoice.quote.get', () => ({ quote_id: props.id }));

const loadError = computed(() => {
  if (status.value !== 'error' || !error.value || blockingError(error.value)) return null;
  const notFound = error.value.code === 'invoice.quote_not_found' || error.value.code === 'not_found';
  return { heading: notFound ? t('invoice.quotes.detail.notFound') : t('invoice.quotes.detail.loadError'), message: notFound ? '' : error.value.message };
});

const shown = computed(() => (quote.value ? quoteStatus(quote.value) : 'pending'));
const pending = computed(() => canAdd.value && quote.value?.status === 'pending');
const convertible = computed(() => canInvoice.value && quote.value?.status === 'accepted');

/** When it was answered, under the status it answered. Who did it is kept as the server's reference of the person, which
 *  is no name to show. */
function decidedRow(doc: QuoteOut) {
  if (!doc.decided_at || (doc.status !== 'accepted' && doc.status !== 'rejected')) return [];
  return [{ key: 'decided', label: t(`invoice.quotes.status.${doc.status}`), value: formatDateTime(doc.decided_at, locale.value) }];
}

const fields = computed(() => {
  const doc = quote.value;
  if (!doc) return [];
  return [
    { key: 'customer', label: t('invoice.quotes.form.customer'), value: doc.customer_name },
    ...contactFacts(doc.customer_contact, t),
    { key: 'date', label: t('invoice.quotes.form.date'), value: formatDate(doc.date, locale.value) },
    { key: 'valid-until', label: t('invoice.quotes.form.validUntil'), value: formatDate(doc.valid_until, locale.value) },
    ...decidedRow(doc),
    ...(doc.invoice ? [{ key: 'invoice', label: t('invoice.quotes.detail.invoice'), links: [{ ...doc.invoice, to: `/invoice/invoices/${doc.invoice.id}` }] }] : []),
    ...(doc.notes ? [{ key: 'notes', label: t('invoice.create.notes'), value: doc.notes }] : []),
  ];
});

const blocks = computed(() => splitBlocks(quote.value?.blocks ?? []));

const { proposed, fact: emailed, unsent } = useDocumentEmails('quote', () => props.id);
const emailing = shallowRef(false);
const converting = shallowRef(false);

/** Its A4, as the server prints it (INVOICE-F33). */
async function pdfFile(): Promise<{ filename: string; blob: Blob }> {
  return downloadable(await client.api.call('invoice.quote.pdf', { quote_id: props.id }));
}

function onConverted(converted: QuoteOut): void {
  if (converted.invoice) void router.push(`/invoice/invoices/${converted.invoice.id}`);
}

const editing = shallowRef(false);
const accept = useCommand('invoice.quote.accept');
const reject = useCommand('invoice.quote.reject');
const answering = shallowRef(false);
const refused = shallowRef<string | null>(null);

/** Asks, then marks the quote `answer` and says so; a refusal stays above the buttons. */
async function answerWith(answer: 'accepted' | 'rejected'): Promise<void> {
  const doc = quote.value;
  if (!doc || answering.value) return;
  refused.value = null;
  const yes = await confirm({
    title: t(`invoice.quotes.answer.${answer}.title`, { number: doc.number }),
    message: t('invoice.quotes.answer.message'),
    confirmLabel: t(`invoice.quotes.answer.${answer}.button`),
    cancelLabel: t('invoice.cancel'),
    confirmIcon: answer === 'accepted' ? 'ion:checkmark-circle-outline' : 'ion:close-circle-outline',
    tone: answer === 'accepted' ? 'primary' : 'danger',
  });
  if (!yes) return;
  const command = answer === 'accepted' ? accept : reject;
  answering.value = true;
  try {
    await command.run({ quote_id: doc.id });
    toastSuccess(t(`invoice.quotes.answer.${answer}.done`, { number: doc.number }));
  } catch {
    refused.value = refusal(command.error.value, t('invoice.quotes.answer.failed'))?.message ?? t('invoice.quotes.answer.failed');
  } finally {
    answering.value = false;
  }
}
</script>

<template>
  <AppPage
    :title="$t('invoice.title')"
    back-href="/invoice/quotes"
    content-layout="detail"
  >
    <PageNotices
      testid="quote-detail"
      :status="status"
      :error="error"
    />
    <InlineFeedback
      v-if="loadError"
      tone="warning"
      data-testid="quote-detail-load-error"
      :heading="loadError.heading"
    >
      {{ loadError.message }}
    </InlineFeedback>
    <div
      v-if="!quote && status === 'loading'"
      class="ion-text-center ion-padding"
    >
      <ion-spinner data-testid="quote-detail-loading" />
    </div>

    <DocumentSheet
      v-if="quote"
      testid="quote-detail"
      :title="$t('invoice.quotes.detail.title', { number: quote.number })"
      :status="$t(`invoice.quotes.status.${shown}`)"
      :tone="quoteTone(shown)"
    >
      <template #actions>
        <ion-button
          v-if="pending"
          fill="outline"
          data-testid="quote-detail-edit"
          :aria-label="$t('invoice.quotes.detail.edit')"
          :title="$t('invoice.quotes.detail.edit')"
          @click="editing = true"
        >
          <HubIcon
            slot="icon-only"
            name="ion:create-outline"
          />
        </ion-button>
        <ExportButton
          testid="quote-detail-pdf"
          regular
          :label="$t('invoice.detail.pdf.button')"
          :pending-label="$t('invoice.detail.pdf.pending')"
          :failed="(reason: string) => $t('invoice.detail.pdf.failed', { reason })"
          :load="pdfFile"
        />
        <ion-button
          v-if="canAdd"
          fill="outline"
          data-testid="quote-detail-email"
          :aria-label="$t('invoice.detail.emailButton')"
          :title="$t('invoice.detail.emailButton')"
          @click="emailing = true"
        >
          <HubIcon
            slot="icon-only"
            name="ion:mail-outline"
          />
        </ion-button>
        <ion-button
          fill="outline"
          color="medium"
          data-testid="quote-detail-back"
          @click="router.push('/invoice/quotes')"
        >
          ← {{ $t('invoice.back') }}
        </ion-button>
      </template>

      <template #notices>
        <InlineFeedback
          v-if="unsent"
          tone="danger"
          data-testid="quote-detail-email-failed"
          :heading="$t('invoice.quotes.email.unsent')"
        >
          {{ unsent.reason }}
        </InlineFeedback>
      </template>

      <DocumentFacts
        testid="quote-detail"
        :fields="fields"
      />
      <DocumentFacts
        v-if="emailed"
        testid="quote-detail"
        :fields="[emailed]"
      />
      <DocumentBlocks
        testid="quote-detail-blocks-before"
        :blocks="blocks.before"
      />
      <InvoiceLinesTable
        :lines="quote.lines"
        :taxes="tax ? [tax] : []"
        :money="moneyOf(quote)"
      />
      <InvoiceTotals :invoice="quote" />
      <DocumentBlocks
        testid="quote-detail-blocks-after"
        :blocks="blocks.after"
      />
      <InlineFeedback
        v-if="refused"
        tone="danger"
        data-testid="quote-detail-error"
      >
        {{ refused }}
      </InlineFeedback>

      <template #footer>
        <template v-if="pending">
          <ion-button
            color="success"
            data-testid="quote-detail-accept"
            :disabled="answering"
            @click="answerWith('accepted')"
          >
            {{ $t('invoice.quotes.answer.accepted.button') }}
          </ion-button>
          <ion-button
            fill="outline"
            color="danger"
            data-testid="quote-detail-reject"
            :disabled="answering"
            @click="answerWith('rejected')"
          >
            {{ $t('invoice.quotes.answer.rejected.button') }}
          </ion-button>
        </template>
        <ion-button
          v-if="convertible"
          color="primary"
          data-testid="quote-detail-convert"
          @click="converting = true"
        >
          {{ $t('invoice.quotes.convert.button') }}
        </ion-button>
      </template>
    </DocumentSheet>

    <QuoteFormModal
      v-if="canAdd"
      v-model:open="editing"
      :quote="quote ?? null"
    />
    <SendEmailModal
      v-if="canAdd"
      v-model:open="emailing"
      kind="quote"
      :document="quote ?? null"
      :proposed="proposed"
    />
    <QuoteConvertModal
      v-if="canInvoice"
      v-model:open="converting"
      :quote="quote ?? null"
      @converted="onConverted"
    />
  </AppPage>
</template>
