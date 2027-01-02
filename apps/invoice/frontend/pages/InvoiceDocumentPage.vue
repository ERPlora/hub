<script setup lang="ts">
// The page of an issued invoice (INVOICE-F17, F18, F25, F26, F19, F05, F08): the A4 the server prints, framed as it is
// (the very page its PDF is printed from), centred on the desk. In the bar, «Copy link» and what can be done with it:
// «Print / PDF» (the business's printer, else the device prints that A4), «Download PDF», «Send by email» and, where
// they apply and for whoever may, «Mark as paid», «Rectify» and «Full invoice». Above the A4, only what it does not
// say: its status, the warning of a full invoice without the customer's tax ID, why the last email did not leave, a
// refusal, its VeriFactu receipt (VERIFACTU-F19, asked for by name: Invoicing does not require VeriFactu), the
// documents it is linked with (each opens for whoever may open it), when it was paid and its emails. With VeriFactu
// on, the A4 waits for its record so that it carries its QR, and is framed again once the record arrives; a record it
// cannot read shows no A4 and prints nothing.
// It follows `invoice.invoice.get` live.
import { CopyLinkButton, InlineFeedback, StatusPill } from '@erplora/ui/components';
import { useLive, useLiveClient } from '@erplora/ui/sdk';
import { AppPage, TopbarButton, useSession } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, shallowRef, useTemplateRef } from 'vue';
import { useRouter } from 'vue-router';

import { useFileDownload } from '../../../../base/frontend/lib/server-file';
import FiscalRecordFollower, { type FiscalRecordState } from '../components/FiscalRecordFollower.vue';
import DocumentFacts from '../components/DocumentFacts.vue';
import PageFrame from '../../../../base/frontend/components/PageFrame.vue';
import PageNotices from '../components/PageNotices.vue';
import RectifyModal from '../components/RectifyModal.vue';
import SendEmailModal from '../components/SendEmailModal.vue';
import SubstituteModal from '../components/SubstituteModal.vue';
import VerifactuReceipt from '../components/VerifactuReceipt.vue';
import '../components/quote-sheet.css';
import { useDocumentEmails } from '../composables/useDocumentEmails';
import { useInvoicePrint } from '../composables/useInvoicePrint';
import { useMarkPaid } from '../composables/useMarkPaid';
import { useLocale, useT } from '../composables/useT';
import { linkedFacts, missingTaxId, statusTone } from '../lib/invoice';
import type { InvoiceOut } from '../../../../frontend/generated/operation-types/invoice';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const props = defineProps<{ id: string }>();

/** A document of a sale, a refund or a void prints as a copy: its original was the till's paper. */
const COPIES = ['sale', 'refund', 'void'];

const router = useRouter();
const client = useLiveClient();
const session = useSession();
const canAdd = computed(() => session.can('invoice.add_invoice'));
const canRectify = computed(() => session.can('invoice.rectify_invoice'));
const t = useT();
const locale = useLocale();
const zone = useBusinessZone();

const { data: invoice, status, error } = useLive('invoice.invoice.get', () => ({ invoice_id: props.id }));

const loadError = computed(() => {
  if (!readFailed(status.value, error.value, invoice.value !== undefined) || !error.value) return null;
  if (error.value.code === 'app_inactive' || error.value.code === 'permission_denied') return null;
  const notFound = error.value.code === 'invoice.not_found' || error.value.code === 'not_found';
  return notFound ? t('invoice.detail.notFound') : t('invoice.detail.loadError');
});
const title = computed(() => (invoice.value ? t('invoice.detail.title', { number: invoice.value.number }) : t('invoice.title')));
const duplicate = computed(() => COPIES.includes(invoice.value?.source_type ?? ''));

/** VeriFactu on in this business and the right to read its records: its record is followed from the start, beside the
 *  invoice, and no longer once the invoice cannot be read (someone else's, to whoever sees only theirs). */
const recordOf = computed(() =>
  !readFailed(status.value, error.value, invoice.value !== undefined) &&
  session.me.value?.apps.some((app) => app.label === 'verifactu' && app.state === 'on') &&
  session.can('verifactu.view_record')
    ? props.id
    : null,
);
const fiscal = shallowRef<FiscalRecordState>({ record: undefined, error: null });
/** Nothing is said of its record before the invoice is there, whichever answer arrives first. */
const recordShown = computed(() => !!recordOf.value && !!invoice.value);
/** Its record (its receipt, and the QR its A4 carries); none without VeriFactu or before VeriFactu has one. */
const record = computed(() => (recordShown.value ? (fiscal.value.record ?? null) : null));
const recordError = computed(() => recordShown.value && !!fiscal.value.error);
const waitingRecord = computed(() => !!recordOf.value && fiscal.value.record === undefined && !fiscal.value.error);

/** Where its A4 is framed from; none until the invoice, and its record with VeriFactu, are known. */
const pageSrc = computed(() => {
  if (!invoice.value || waitingRecord.value) return null;
  const query = new URLSearchParams({ invoice_id: props.id });
  if (duplicate.value) query.set('duplicate', 'true');
  return `/api/invoice/invoices/page?${query}`;
});
/** The A4 is framed again when its record arrives, so that it carries the QR. */
const frameKey = computed(() => record.value?.id ?? 'none');
const readyKey = shallowRef<string | null>(null);
const paper = useTemplateRef<InstanceType<typeof PageFrame>>('paper');

const facts = computed(() => (invoice.value ? linkedFacts(invoice.value, t, { locale: locale.value, timeZone: zone.value }) : []));
const { proposed, senders, recipients, fact: emailed, unsent } = useDocumentEmails('invoice', () => props.id);

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────
const paid = useMarkPaid();
const rectifyOpen = shallowRef(false);
const emailOpen = shallowRef(false);
const substituteOpen = shallowRef(false);
const printing = useInvoicePrint({
  invoiceId: () => props.id,
  duplicate: () => duplicate.value,
  device: async () => paper.value?.print(),
});
const printable = computed(() => !!pageSrc.value && readyKey.value === frameKey.value && !printing.sending.value);
const pdf = useFileDownload('invoice.detail.pdf.failed');

function download(): void {
  void pdf.download(() => client.api.call('invoice.invoice.pdf', { invoice_id: props.id, duplicate: duplicate.value }));
}

function onSubstituted(full: InvoiceOut): void {
  void router.push(`/invoice/invoices/${full.id}`);
}
</script>

<template>
  <AppPage
    :title="title"
    back-href="/invoice/invoices"
  >
    <template
      v-if="invoice"
      #actions
    >
      <CopyLinkButton data-testid="invoice-document-copy-link" />
      <TopbarButton
        icon="ion:receipt-outline"
        :label="$t('invoice.detail.print')"
        :disabled="!printable"
        data-testid="invoice-document-print"
        @press="printing.print()"
      />
      <TopbarButton
        icon="ion:download-outline"
        :label="pdf.preparing.value ? $t('invoice.detail.pdf.pending') : $t('invoice.detail.pdf.button')"
        :disabled="pdf.preparing.value"
        data-testid="invoice-document-pdf"
        @press="download()"
      />
      <TopbarButton
        v-if="canAdd"
        icon="ion:mail-outline"
        :label="$t('invoice.detail.emailButton')"
        data-testid="invoice-document-email"
        @press="emailOpen = true"
      />
      <TopbarButton
        v-if="canAdd && invoice.can_mark_paid"
        icon="ion:checkmark-circle-outline"
        :label="$t('invoice.detail.actions.markPaid')"
        :disabled="paid.pending.value === invoice.id"
        data-testid="invoice-document-mark-paid"
        @press="paid.mark(invoice)"
      />
      <TopbarButton
        v-if="canRectify && invoice.can_rectify"
        icon="ion:arrow-undo-outline"
        color="danger"
        :label="$t('invoice.detail.actions.rectify')"
        data-testid="invoice-document-rectify"
        @press="rectifyOpen = true"
      />
      <ion-button
        v-if="canAdd && invoice.can_substitute"
        fill="solid"
        class="sheet-desk__primary"
        data-testid="invoice-document-substitute"
        @click="substituteOpen = true"
      >
        {{ $t('invoice.detail.actions.substitute') }}
      </ion-button>
    </template>

    <PageNotices
      testid="invoice-document"
      :status="status"
      :error="error"
    />
    <FiscalRecordFollower
      v-if="recordOf"
      :key="recordOf"
      :invoice-id="recordOf"
      @change="fiscal = $event"
    />
    <div class="sheet-desk">
      <div class="sheet-desk__notices">
        <StatusPill
          v-if="invoice"
          :tone="statusTone(invoice.shown_status)"
          :label="$t(`invoice.status.${invoice.shown_status}`)"
          data-testid="invoice-document-status"
        />
        <InlineFeedback
          v-if="loadError"
          tone="warning"
          :heading="loadError"
          data-testid="invoice-document-load-error"
        />
        <InlineFeedback
          v-if="invoice && missingTaxId(invoice)"
          tone="warning"
          data-testid="invoice-missing-tax-id"
        >
          {{ $t('invoice.detail.missingTaxId') }}
        </InlineFeedback>
        <InlineFeedback
          v-if="unsent"
          tone="danger"
          :heading="$t('invoice.email.unsent')"
          data-testid="invoice-document-email-failed"
        >
          {{ unsent.reason }}
        </InlineFeedback>
        <InlineFeedback
          v-if="paid.refused.value"
          tone="danger"
          answers
          data-testid="invoice-document-refusal"
        >
          {{ paid.refused.value }}
        </InlineFeedback>
        <InlineFeedback
          v-if="recordError"
          tone="danger"
          role="alert"
          :heading="$t('invoice.page.recordUnreadable')"
          data-testid="invoice-document-record-error"
        />
        <VerifactuReceipt
          v-if="record"
          :record="record"
        />
        <DocumentFacts
          v-if="facts.length || emailed"
          testid="invoice-document"
          :fields="emailed ? [...facts, emailed] : facts"
        />
      </div>
      <PageFrame
        v-if="(invoice || !error) && !recordError"
        ref="paper"
        :key="frameKey"
        :src="pageSrc"
        :title="title"
        testid="invoice-document"
        marker=".sheet"
        @ready="readyKey = frameKey"
      />
    </div>

    <RectifyModal
      v-if="canRectify"
      v-model:open="rectifyOpen"
      :invoice="invoice ?? null"
    />
    <SendEmailModal
      v-if="canAdd"
      v-model:open="emailOpen"
      :document="invoice ?? null"
      :proposed="proposed"
      :senders="senders"
      :recipients="recipients"
    />
    <SubstituteModal
      v-if="canAdd"
      v-model:open="substituteOpen"
      :ticket="invoice ?? null"
      @substituted="onSubstituted"
    />
  </AppPage>
</template>
