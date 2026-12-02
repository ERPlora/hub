<script setup lang="ts">
// The open quote (INVOICE-F31, F29, F30), its own page with Back to the list: «Quote <number>» with its status (a
// pending quote past its validity says «Expired»), its customer, date, validity, when it was answered, its notes, its
// lines and its totals, the server's figures, followed live (`invoice.quote.get`). While it is
// pending (expired too: a late answer still counts), whoever makes quotes changes it («Edit quote») and marks it
// accepted or rejected; each answer is asked first, because an answered quote no longer changes, and a refusal is said
// right above the buttons.
import { formatDateTime, InlineFeedback, useConfirm } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { AppPage, HubIcon, toastSuccess, useSession } from '@erplora/ui/shell';
import { IonButton, IonSpinner } from '@ionic/vue';
import { computed, shallowRef } from 'vue';
import { useRouter } from 'vue-router';

import { useTaxKind } from '../../../tax/frontend/composables/useTaxName';
import DocumentFacts from '../components/DocumentFacts.vue';
import DocumentSheet from '../components/DocumentSheet.vue';
import InvoiceLinesTable from '../components/InvoiceLinesTable.vue';
import InvoiceTotals from '../components/InvoiceTotals.vue';
import PageNotices, { blockingError } from '../components/PageNotices.vue';
import QuoteFormModal from '../components/QuoteFormModal.vue';
import { useLocale, useT } from '../composables/useT';
import { formatDate, moneyOf } from '../lib/format';
import { quoteStatus, quoteTone } from '../lib/quote';
import { refusal } from '../lib/refusal';
import type { QuoteOut } from '../operations/quotes';

const props = defineProps<{ id: string }>();

const router = useRouter();
const session = useSession();
const canAdd = computed(() => session.can('invoice.add_quote'));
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
    { key: 'date', label: t('invoice.quotes.form.date'), value: formatDate(doc.date, locale.value) },
    { key: 'valid-until', label: t('invoice.quotes.form.validUntil'), value: formatDate(doc.valid_until, locale.value) },
    ...decidedRow(doc),
    ...(doc.notes ? [{ key: 'notes', label: t('invoice.create.notes'), value: doc.notes }] : []),
  ];
});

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
        <ion-button
          fill="outline"
          color="medium"
          data-testid="quote-detail-back"
          @click="router.push('/invoice/quotes')"
        >
          ← {{ $t('invoice.back') }}
        </ion-button>
      </template>

      <DocumentFacts
        testid="quote-detail"
        :fields="fields"
      />
      <InvoiceLinesTable
        :lines="quote.lines"
        :taxes="tax ? [tax] : []"
        :money="moneyOf(quote)"
      />
      <InvoiceTotals :invoice="quote" />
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
      </template>
    </DocumentSheet>

    <QuoteFormModal
      v-if="canAdd"
      v-model:open="editing"
      :quote="quote ?? null"
    />
  </AppPage>
</template>
