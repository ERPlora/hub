<script setup lang="ts">
// A manual invoice written on its sheet (INVOICE-F03, F38), the quote's sheet with what an invoice says besides: in its
// head its series, its dates and how it is paid; its recipient whole (an invoice needs the customer's name, tax ID and
// address; a ticket does not); and, under its totals, the IRPF withholding, except on a ticket. Nothing is kept before
// «Issue invoice», which issues it and opens it; leaving with something written asks first. On a phone the total and
// «Issue invoice» stay below. Its template is chosen in the bar or in «⋮», and the sheet shows its logo and its colour
// (INVOICE-F39). Opened from an accepted quote (`quoteId`, INVOICE-F35), it starts with what the quote says,
// whose rows, footnote and «Attention of» are only read, and issuing it converts the quote; Back returns to the quote.
// To whoever issues invoices, the page offers the assistant its tool, and what the assistant proposes waits on the sheet
// for the person to accept or undo it (INVOICE-F40).
import { InlineFeedback, useAssistantPageTools } from '@erplora/ui/components';
import { AppPage, useSession } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed } from 'vue';

import BusinessMoneyError from '../../../../base/frontend/components/BusinessMoneyError.vue';
import { usePhone } from '../../../../base/frontend/lib/phone';
import InvoiceSheetTerms from '../components/InvoiceSheetTerms.vue';
import RecipientFields from '../components/RecipientFields.vue';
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
import WithholdingSelect from '../components/WithholdingSelect.vue';
import '../components/quote-sheet.css';
import { useInvoiceSheet } from '../composables/useInvoiceSheet';
import { useSheetLeave } from '../composables/useSheetChanges';
import { useLocale, useT } from '../composables/useT';
import { useTemplateMenu } from '../composables/useTemplateMenu';
import { formatMoney } from '../lib/format';

const props = defineProps<{ quoteId?: string }>();

const t = useT();
const locale = useLocale();
const phone = usePhone();
const session = useSession();
const { draft, source, quote, ready, issuer, brand, figures, rateLabel, issue, sheet, proposals, templates, heading, withheld } = useInvoiceSheet(
  () => props.quoteId,
);
const menu = useTemplateMenu(templates);
const { lines, terms } = draft;
const { recipient, withholding } = terms;
const problems = issue.problems;

const title = computed(() => {
  if (!source) return t('invoice.create.title');
  return quote.value ? t('invoice.quotes.convert.title', { number: quote.value.number }) : t('invoice.quotes.convert.button');
});
const backHref = props.quoteId ? `/invoice/quotes/${props.quoteId}` : '/invoice/invoices';
const disabled = computed(() => issue.busy.value || !lines.money.value || !ready.value);
const total = computed(() => formatMoney(figures.value.total, locale.value, lines.money.value));

const { mayLeave } = useSheetLeave(() => !issue.issued.value && draft.dirty.value, 'invoice.sheet.unsaved.invoiceMessage');
const proposing = computed(() => ready.value && !issue.issued.value && session.can('invoice.add_invoice'));
useAssistantPageTools(() => (proposing.value ? [proposals.tool] : []));
</script>

<template>
  <AppPage
    :title="title"
    :back-href="backHref"
    :before-back="mayLeave"
  >
    <template #actions>
      <template v-if="ready">
        <SheetTemplatePicker
          :templates="templates"
          :menu="menu"
        />
        <SheetMore
          :templates="templates"
          :menu="menu"
        />
      </template>
      <ion-button
        v-if="!phone"
        fill="solid"
        class="sheet-desk__primary"
        :disabled="disabled"
        data-testid="invoice-sheet-issue"
        @click="issue.run()"
      >
        {{ $t('invoice.create.submit') }}
      </ion-button>
    </template>

    <div class="sheet-desk">
      <div class="sheet-desk__notices">
        <BusinessMoneyError />
        <InlineFeedback
          v-if="lines.territoryUnknown.value"
          tone="warning"
          :heading="lines.territoryUnknown.value"
          data-testid="invoice-sheet-territory"
        />
        <InlineFeedback
          v-if="source?.loadError.value"
          tone="warning"
          :heading="source.loadError.value"
          data-testid="invoice-sheet-load-error"
        />
        <SheetStartFailure
          v-if="templates.failure.value"
          :reason="templates.failure.value"
          @retry="templates.retry()"
        />
        <SheetFailure
          v-if="issue.failure.value"
          :failure="issue.failure.value"
          :heading="$t('invoice.create.failed')"
          testid="invoice-sheet"
          @retry="issue.run()"
        />
      </div>

      <SheetPaper
        v-if="ready"
        :look="templates.look.value"
        data-testid="invoice-sheet-paper"
      >
        <SheetHead
          :brand="brand"
          :heading="heading"
          :logo="templates.look.value.logo"
          number=""
        >
          <InvoiceSheetTerms
            :terms="terms"
            :errors="problems"
          />
        </SheetHead>
        <SheetParties
          v-model:contact="draft.contact.value"
          :issuer="issuer ?? null"
          :business-name="brand"
          :card="null"
          :readonly="!!source"
          :contact-error="problems.customer_contact"
        >
          <template #customer>
            <RecipientFields
              v-model="recipient"
              :field-errors="problems"
            />
          </template>
        </SheetParties>
        <SheetBody
          v-model:lines="lines.lines.value"
          v-model:notes="draft.notes.value"
          :sheet="sheet"
          :figures="figures"
          :totals="figures"
          :money="lines.money.value"
          :tax="lines.tax.value"
          :rate-label="rateLabel"
          :default-rate="lines.defaultRate.value"
          :errors="problems"
          :fixed-rows="!!source"
          :withheld="withheld"
          :proposals="proposals"
        >
          <template #totals>
            <div
              v-if="terms.full.value"
              class="sheet-withholding"
            >
              <WithholdingSelect
                v-model="withholding"
                :error-text="problems.withholding_rate"
              />
            </div>
          </template>
        </SheetBody>
      </SheetPaper>
      <SheetLoading
        v-else-if="!source?.loadError.value && !templates.failure.value"
        testid="invoice-sheet-loading"
      />
    </div>

    <template
      v-if="phone"
      #footer
    >
      <SheetFoot
        :total="total"
        :label="$t('invoice.create.submit')"
        :disabled="disabled"
        testid="invoice-sheet"
        button="invoice-sheet-issue"
        @press="issue.run()"
      />
    </template>

    <SheetTemplateWindows
      :templates="templates"
      :menu="menu"
      :texts="draft.texts.payload"
    />
  </AppPage>
</template>
