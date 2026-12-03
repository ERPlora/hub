<script setup lang="ts">
// A quote written on its sheet (INVOICE-F36), a whole page that is the document itself: what is seen is what its PDF
// prints. The bar holds Back, its title and what can be done with it (download its PDF, email it, mark it as sent,
// accepted or rejected, «Save»); an accepted one converts into an invoice. While a draft or pending, whoever makes
// quotes writes it; answered or invoiced, or for whoever only looks, the page is the A4 the server prints of it. On a
// phone the total and «Save» stay below.
import { InlineFeedback, StatusPill } from '@erplora/ui/components';
import { AppPage, TopbarButton, useSession } from '@erplora/ui/shell';
import { IonButton, IonSkeletonText } from '@ionic/vue';
import { computed, shallowRef } from 'vue';
import { useRouter } from 'vue-router';

import { usePhone } from '../../../../base/frontend/lib/phone';
import DocumentFacts from '../components/DocumentFacts.vue';
import DocumentFrame from '../components/DocumentFrame.vue';
import QuoteConvertModal from '../components/QuoteConvertModal.vue';
import QuoteHeadDates from '../components/QuoteHeadDates.vue';
import SendEmailModal from '../components/SendEmailModal.vue';
import SheetBody from '../components/SheetBody.vue';
import SheetFailure from '../components/SheetFailure.vue';
import SheetFoot from '../components/SheetFoot.vue';
import SheetHead from '../components/SheetHead.vue';
import SheetParties from '../components/SheetParties.vue';
import '../components/quote-sheet.css';
import { useDocumentEmails } from '../composables/useDocumentEmails';
import { useQuoteSheet } from '../composables/useQuoteSheet';
import { useSheetLeave } from '../composables/useSheetChanges';
import { useLocale, useT } from '../composables/useT';
import { formatDate, formatMoney } from '../lib/format';
import { quoteStatus, quoteTone } from '../lib/quote';
import type { QuoteOut } from '../operations/quotes';

const props = defineProps<{ id?: string }>();

const t = useT();
const locale = useLocale();
const router = useRouter();
const session = useSession();
const phone = usePhone();
const canAdd = computed(() => session.can('invoice.add_quote'));
const canInvoice = computed(() => canAdd.value && session.can('invoice.add_invoice'));

const { quote, live, issuer, draft, actions, sheet, ready, editable, figures, rateLabel, today, brand } = useQuoteSheet(() => props.id);
const emails = props.id ? useDocumentEmails('quote', () => props.id as string) : null;
const lines = draft.lines;

const readonly = computed(() => !editable.value);
const status = computed(() => (quote.value ? quoteStatus(quote.value) : null));
const title = computed(() => (quote.value ? t('invoice.quotes.detail.title', { number: quote.value.number }) : t('invoice.quotes.form.newTitle')));
const open = computed(() => canAdd.value && (quote.value?.status === 'draft' || quote.value?.status === 'pending'));
const convertible = computed(() => canInvoice.value && quote.value?.status === 'accepted');
const totals = computed(() =>
  readonly.value && quote.value
    ? { base: quote.value.base_amount, tax: quote.value.tax_amount, total: quote.value.total_amount, rates: figures.value.rates }
    : figures.value,
);
const total = computed(() => formatMoney(totals.value.total, locale.value, lines.money.value));

const loadError = computed(() => {
  const error = live?.error.value;
  if (!error || quote.value) return null;
  const notFound = error.code === 'invoice.quote_not_found' || error.code === 'not_found';
  return notFound ? t('invoice.quotes.detail.notFound') : t('invoice.quotes.detail.loadError');
});

const answered = computed(() => {
  const doc = quote.value;
  if (!doc || doc.status === 'draft' || doc.status === 'pending') return null;
  if (doc.status === 'invoiced') return { tone: 'neutral' as const, heading: t('invoice.sheet.answered.invoiced', { number: doc.invoice?.number ?? '' }) };
  const date = doc.decided_at ? formatDate(doc.decided_at.slice(0, 10), locale.value) : '';
  return { tone: doc.status === 'accepted' ? ('success' as const) : ('neutral' as const), heading: t(`invoice.sheet.answered.${doc.status}`, { date }) };
});

const { mayLeave } = useSheetLeave(() => editable.value && draft.dirty.value, 'invoice.sheet.unsaved.message');

const emailing = shallowRef(false);
const converting = shallowRef(false);

async function email(): Promise<void> {
  if (await actions.saved()) emailing.value = true;
}

function onConverted(converted: QuoteOut): void {
  if (converted.invoice) void router.push(`/invoice/invoices/${converted.invoice.id}`);
}
</script>

<template>
  <AppPage
    :title="title"
    back-href="/invoice/quotes"
    :before-back="mayLeave"
  >
    <template #actions>
      <TopbarButton
        v-if="quote"
        icon="ion:download-outline"
        :label="actions.preparing.value ? $t('invoice.detail.pdf.pending') : $t('invoice.detail.pdf.button')"
        data-testid="quote-sheet-pdf"
        @press="actions.pdf()"
      />
      <TopbarButton
        v-if="quote && canAdd"
        icon="ion:mail-outline"
        :label="$t('invoice.detail.emailButton')"
        data-testid="quote-sheet-email"
        @press="email()"
      />
      <TopbarButton
        v-if="open && quote?.status === 'draft'"
        icon="ion:send"
        :label="$t('invoice.sheet.actions.markSent')"
        data-testid="quote-sheet-mark-sent"
        @press="actions.markSent()"
      />
      <TopbarButton
        v-if="open"
        icon="ion:checkmark-circle-outline"
        :label="$t('invoice.sheet.actions.accept')"
        data-testid="quote-sheet-accept"
        @press="actions.answer('accepted')"
      />
      <TopbarButton
        v-if="open"
        icon="ion:close-circle-outline"
        :label="$t('invoice.sheet.actions.reject')"
        data-testid="quote-sheet-reject"
        @press="actions.answer('rejected')"
      />
      <ion-button
        v-if="convertible && !phone"
        fill="solid"
        class="sheet-desk__primary"
        data-testid="quote-sheet-convert"
        @click="converting = true"
      >
        {{ $t('invoice.quotes.convert.button') }}
      </ion-button>
      <ion-button
        v-if="editable && ready && !phone"
        fill="solid"
        class="sheet-desk__primary"
        :disabled="actions.busy.value"
        data-testid="quote-sheet-save"
        @click="actions.save()"
      >
        {{ $t('invoice.sheet.actions.save') }}
      </ion-button>
    </template>

    <div class="sheet-desk">
      <div class="sheet-desk__notices">
        <StatusPill
          v-if="status"
          :tone="quoteTone(status)"
          :label="$t(`invoice.quotes.status.${status}`)"
          data-testid="quote-sheet-status"
        />
        <InlineFeedback
          v-if="loadError"
          tone="warning"
          :heading="loadError"
          data-testid="quote-sheet-load-error"
        />
        <SheetFailure
          v-if="actions.failure.value"
          :failure="actions.failure.value"
          :heading="$t('invoice.sheet.saveFailed')"
          testid="quote-sheet"
          @retry="actions.save()"
        />
        <InlineFeedback
          v-if="answered"
          :tone="answered.tone"
          :heading="answered.heading"
          data-testid="quote-sheet-answered"
        >
          {{ $t('invoice.sheet.answered.locked') }}
          <template
            v-if="quote?.invoice"
            #actions
          >
            <ion-button
              fill="outline"
              :router-link="`/invoice/invoices/${quote.invoice.id}`"
              data-testid="quote-sheet-invoice-link"
            >
              {{ quote.invoice.number }}
            </ion-button>
          </template>
        </InlineFeedback>
        <DocumentFacts
          v-if="emails?.fact.value"
          testid="quote-sheet"
          :fields="[emails.fact.value]"
        />
        <InlineFeedback
          v-if="emails?.unsent.value"
          tone="danger"
          :heading="$t('invoice.quotes.email.unsent')"
          data-testid="quote-sheet-email-failed"
        >
          {{ emails.unsent.value.reason }}
        </InlineFeedback>
      </div>

      <DocumentFrame
        v-if="ready && readonly && quote"
        :src="`/api/invoice/quotes/page?quote_id=${quote.id}`"
        :title="title"
        testid="quote-sheet-document"
      />
      <article
        v-else-if="ready"
        class="sheet-paper"
        data-testid="quote-sheet-paper"
      >
        <SheetHead
          :brand="brand"
          :number="quote?.number ?? ''"
        >
          <template #meta>
            <QuoteHeadDates
              v-model:date="draft.date.value"
              v-model:valid-until="draft.validUntil.value"
              :today="today"
              :readonly="readonly"
              :errors="actions.problems.value"
            />
          </template>
        </SheetHead>
        <SheetParties
          v-model:customer-name="draft.customerName.value"
          v-model:contact="draft.contact.value"
          :issuer="issuer ?? null"
          :business-name="brand"
          :card="draft.card.value"
          :readonly="readonly"
          :customer-error="actions.problems.value.customer_name"
          @pick="draft.pick"
        />
        <SheetBody
          v-model:lines="lines.lines.value"
          v-model:notes="draft.notes.value"
          :sheet="sheet"
          :figures="figures"
          :totals="totals"
          :money="lines.money.value"
          :tax="lines.tax.value"
          :rate-label="rateLabel"
          :default-rate="lines.defaultRate.value"
          :errors="actions.problems.value"
          :readonly="readonly"
        />
      </article>
      <article
        v-else-if="!loadError"
        class="sheet-paper sheet-paper--loading"
        data-testid="quote-sheet-loading"
      >
        <ion-skeleton-text
          v-for="width in [40, 30, 90, 70, 100, 100, 100, 60]"
          :key="width"
          animated
          :style="{ width: `${width}%` }"
        />
      </article>
    </div>

    <template
      v-if="phone && ready && (editable || convertible)"
      #footer
    >
      <SheetFoot
        :total="total"
        :label="editable ? $t('invoice.sheet.actions.save') : $t('invoice.quotes.convert.button')"
        :disabled="editable && actions.busy.value"
        testid="quote-sheet"
        :button="editable ? 'quote-sheet-save' : 'quote-sheet-convert'"
        @press="editable ? actions.save() : (converting = true)"
      />
    </template>

    <SendEmailModal
      v-if="canAdd && quote"
      v-model:open="emailing"
      kind="quote"
      :document="quote"
      :proposed="emails?.proposed.value ?? ''"
      :senders="emails?.senders.value ?? []"
    />
    <QuoteConvertModal
      v-if="canInvoice && quote"
      v-model:open="converting"
      :quote="quote"
      @converted="onConverted"
    />
  </AppPage>
</template>
