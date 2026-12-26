<script setup lang="ts">
// A quote written on its sheet (INVOICE-F36), a whole page that is the document itself: what is seen is what its PDF
// prints. The bar holds Back, its title, «Copy link» once saved and what can be done with it (download its PDF,
// email it, mark it as sent, accepted or rejected, «Save»); an accepted or partially invoiced one opens the sheet of
// its next invoice (INVOICE-F35). While a draft or pending, whoever makes quotes writes it; answered or invoiced, or
// for whoever only looks, the page is the A4 the server prints of it, with a button for each of its invoices they may
// open. While the bar folds its actions into «⋮» (a phone, or a tablet whose title has no room) the total and «Save» stay below.
// Its template is chosen in the bar or in «⋮», and the sheet shows its logo and its colour (INVOICE-F39). While it
// is written, the page offers the assistant its tool, and what the assistant proposes waits on the sheet for the
// person to accept or undo it (INVOICE-F40).
import { CopyLinkButton, InlineFeedback, StatusPill, useAssistantPageTools } from '@erplora/ui/components';
import { AppPage, TopbarButton, useBarFolded, useSession, useUnsavedScreen } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, shallowRef } from 'vue';
import { useRouter } from 'vue-router';

import DocumentFacts from '../components/DocumentFacts.vue';
import PageFrame from '../../../../base/frontend/components/PageFrame.vue';
import { todayIn } from '../../../../base/frontend/lib/zone';
import QuoteHeadDates from '../components/QuoteHeadDates.vue';
import SendEmailModal from '../components/SendEmailModal.vue';
import SheetBody from '../components/SheetBody.vue';
import SheetFailure from '../components/SheetFailure.vue';
import SheetFoot from '../components/SheetFoot.vue';
import SheetHead from '../components/SheetHead.vue';
import SheetLoading from '../components/SheetLoading.vue';
import SheetMore from '../components/SheetMore.vue';
import SheetPaper from '../components/SheetPaper.vue';
import SheetParties from '../components/SheetParties.vue';
import SheetStartFailure from '../components/SheetStartFailure.vue';
import SheetTemplatePicker from '../components/SheetTemplatePicker.vue';
import SheetTemplateWindows from '../components/SheetTemplateWindows.vue';
import '../components/quote-sheet.css';
import { useDocumentEmails } from '../composables/useDocumentEmails';
import { useQuoteSheet } from '../composables/useQuoteSheet';
import { useLocale, useT } from '../composables/useT';
import { useTemplateMenu } from '../composables/useTemplateMenu';
import { formatDate, formatMoney } from '../lib/format';
import { quoteStatus, quoteTone } from '../lib/quote';

const props = defineProps<{ id?: string }>();

const t = useT();
const locale = useLocale();
const router = useRouter();
const session = useSession();
const folded = useBarFolded();
const canAdd = computed(() => session.can('invoice.add_quote'));
const canInvoice = computed(() => canAdd.value && session.can('invoice.add_invoice'));

const { quote, live, issuer, draft, actions, sheet, proposals, templates, ready, editable, figures, rateLabel, zone, today, brand } = useQuoteSheet(() => props.id);
const emails = props.id ? useDocumentEmails('quote', () => props.id as string) : null;
const lines = draft.lines;
const menu = useTemplateMenu(templates);

const readonly = computed(() => !editable.value);
/** Being saved, or its total not known yet. */
const saving = computed(() => actions.busy.value || lines.pending.value);
const status = computed(() => (quote.value ? quoteStatus(quote.value) : null));
const title = computed(() => {
  if (quote.value) return t('invoice.quotes.detail.title', { number: quote.value.number });
  return props.id ? t('invoice.title') : t('invoice.quotes.form.newTitle');
});
const open = computed(() => canAdd.value && (quote.value?.status === 'draft' || quote.value?.status === 'pending'));
const convertible = computed(() => canInvoice.value && (quote.value?.status === 'accepted' || quote.value?.status === 'partially_invoiced'));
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

const openInvoices = computed(() => quote.value?.invoices.filter((invoice) => invoice.can_open) ?? []);

const answered = computed(() => {
  const doc = quote.value;
  if (!doc || doc.status === 'draft' || doc.status === 'pending') return null;
  if (doc.status === 'invoiced' || doc.status === 'partially_invoiced') {
    const numbers = new Intl.ListFormat(locale.value, { type: 'conjunction' }).format(doc.invoices.map((invoice) => invoice.number));
    const key = doc.status === 'invoiced' ? 'invoiced' : 'partiallyInvoiced';
    return { tone: 'neutral' as const, heading: t(`invoice.sheet.answered.${key}`, { number: numbers }) };
  }
  const date = doc.decided_at ? formatDate(todayIn(zone.value, new Date(doc.decided_at)), locale.value) : '';
  return { tone: doc.status === 'accepted' ? ('success' as const) : ('neutral' as const), heading: t(`invoice.sheet.answered.${doc.status}`, { date }) };
});

useUnsavedScreen(() => editable.value && actions.unsaved.value);
useAssistantPageTools(() => (editable.value && ready.value ? [proposals.tool] : []));

const emailing = shallowRef(false);

async function email(): Promise<void> {
  if (await actions.saved()) emailing.value = true;
}

function invoiceIt(): void {
  if (quote.value) void router.push(`/invoice/quotes/${quote.value.id}/invoice`);
}
</script>

<template>
  <AppPage
    :title="title"
    back-href="/invoice/quotes"
  >
    <template #actions>
      <CopyLinkButton
        v-if="quote"
        data-testid="quote-sheet-copy-link"
      />
      <SheetTemplatePicker
        v-if="editable && ready"
        :templates="templates"
        :menu="menu"
      />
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
      <SheetMore
        v-if="editable && ready"
        :templates="templates"
        :menu="menu"
      />
      <ion-button
        v-if="convertible && !folded"
        fill="solid"
        class="sheet-desk__primary"
        data-testid="quote-sheet-convert"
        @click="invoiceIt()"
      >
        {{ $t('invoice.quotes.convert.button') }}
      </ion-button>
      <ion-button
        v-if="editable && ready && !folded"
        fill="solid"
        class="sheet-desk__primary"
        :disabled="saving"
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
        <InlineFeedback
          v-if="editable && draft.taxChanged.value"
          tone="warning"
          :heading="$t('invoice.sheet.taxChanged')"
          data-testid="quote-sheet-tax-changed"
        />
        <SheetStartFailure
          v-if="templates.failure.value"
          :reason="templates.failure.value"
          @retry="templates.retry()"
        />
        <SheetFailure
          v-if="actions.failure.value"
          :failure="actions.failure.value"
          :heading="actions.heading.value"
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
            v-if="openInvoices.length"
            #actions
          >
            <ion-button
              v-for="invoice in openInvoices"
              :key="invoice.id"
              fill="outline"
              :router-link="`/invoice/invoices/${invoice.id}`"
              data-testid="quote-sheet-invoice-link"
            >
              {{ invoice.number }}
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

      <PageFrame
        v-if="ready && readonly && quote"
        :src="`/api/invoice/quotes/page?quote_id=${quote.id}`"
        :title="title"
        testid="quote-sheet-document"
        marker=".sheet"
      />
      <SheetPaper
        v-else-if="ready"
        :look="templates.look.value"
        data-testid="quote-sheet-paper"
      >
        <SheetHead
          :brand="brand"
          :logo="templates.look.value.logo"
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
          :contact-error="actions.problems.value.customer_contact"
          :proposals="proposals"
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
          :catalog="lines.reads.catalog"
          :errors="actions.problems.value"
          :readonly="readonly"
          :proposals="proposals"
        />
      </SheetPaper>
      <SheetLoading
        v-else-if="!loadError && !templates.failure.value"
        testid="quote-sheet-loading"
      />
    </div>

    <template
      v-if="folded && ready && (editable || convertible)"
      #footer
    >
      <SheetFoot
        :total="total"
        :label="editable ? $t('invoice.sheet.actions.save') : $t('invoice.quotes.convert.button')"
        :disabled="editable && saving"
        testid="quote-sheet"
        :button="editable ? 'quote-sheet-save' : 'quote-sheet-convert'"
        @press="editable ? actions.save() : invoiceIt()"
      />
    </template>

    <SheetTemplateWindows
      v-if="editable"
      :templates="templates"
      :menu="menu"
      :texts="draft.texts.payload"
    />
    <SendEmailModal
      v-if="canAdd && quote"
      v-model:open="emailing"
      kind="quote"
      :document="quote"
      :proposed="emails?.proposed.value ?? ''"
      :senders="emails?.senders.value ?? []"
      :recipients="emails?.recipients.value ?? null"
    />
  </AppPage>
</template>
