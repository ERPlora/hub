<script setup lang="ts">
// The window of a screen's QR cards before they leave, the one every QR of the Hub opens: it names the read that
// gives the cards (`source`) and its params, and shows the page the server makes of them, the one the PDF is printed
// from: one card alone, in a window as narrow as a receipt's, or a sheet of several on A4 (`sheet`). Under it, buttons
// that are only their icon: «Download PDF» saves the PDF of the same cards and «Print on A4» prints the page itself,
// both once the page has come; «Print on the receipt printer» sends each card to the business's receipt printer, and
// the notice names the printer as Sales' does. A print that fails says so. A screen adds its own buttons after them.
import { PaperModal } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { HubIcon, toastError } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, shallowRef, useTemplateRef, watch } from 'vue';

import { useBaseI18n } from '../lib/i18n';
import { printRefusal, withReason } from '../lib/print-paper';
import { sayQueued } from '../lib/print-queued';
import { qrCardsAsked, qrCardsPage, useQrCardsPdf } from '../lib/qr-cards';
import PageFrame from './PageFrame.vue';

const props = defineProps<{
  /** The read that gives the cards, by its name. */
  source: string;
  /** Its params; none: every card it gives. */
  params?: Record<string, unknown>;
  /** The window's name: «QR of table 4», «QR codes of the tables». */
  title: string;
  /** Prefix of the test ids: `-modal`, `-page`, `-download`, `-print` and `-ticket`. */
  testid: string;
  /** Several cards: as wide as an A4 sheet. */
  sheet?: boolean;
}>();
const open = defineModel<boolean>('open', { required: true });

const { t } = useBaseI18n();
const paper = useTemplateRef<InstanceType<typeof PageFrame>>('paper');

const asked = computed(() => qrCardsAsked(props.source, props.params));
const src = computed(() => qrCardsPage(asked.value));

/** The page has come into its frame: there is something to print and to download. */
const ready = shallowRef(false);
watch([open, src], () => (ready.value = false));

const pdf = useQrCardsPdf();

const ticket = useCommand('base.qr_card.print');
async function printTicket(): Promise<void> {
  try {
    sayQueued(await ticket.run(asked.value), t);
  } catch (error) {
    toastError(error instanceof Error && error.message ? error.message : t('base.qrCards.printFailed'));
  }
}

const printing = shallowRef(false);
async function print(): Promise<void> {
  printing.value = true;
  try {
    await paper.value?.print();
  } catch (error) {
    toastError(withReason(t('base.qrCards.printFailed'), printRefusal(error, t)));
  } finally {
    printing.value = false;
  }
}
</script>

<template>
  <PaperModal
    v-model:open="open"
    :sheet="props.sheet"
    :label="props.title"
    :testid="props.testid"
  >
    <PageFrame
      ref="paper"
      :src="src"
      :title="props.title"
      marker=".qr-sheet"
      :fit="!props.sheet"
      :testid="`${props.testid}-page`"
      @ready="ready = true"
    />
    <template #footer>
      <div class="ep-paper-modal__actions">
        <ion-button
          fill="outline"
          :disabled="!ready || pdf.preparing.value"
          :aria-label="t('base.qrCards.download')"
          :title="t('base.qrCards.download')"
          :data-testid="`${props.testid}-download`"
          @click="pdf.download(asked)"
        >
          <HubIcon
            slot="icon-only"
            name="ion:download-outline"
          />
        </ion-button>
        <ion-button
          :disabled="!ready || printing"
          :aria-label="t('base.qrCards.print')"
          :title="t('base.qrCards.print')"
          :data-testid="`${props.testid}-print`"
          @click="print"
        >
          <HubIcon
            slot="icon-only"
            name="lucide:printer"
          />
        </ion-button>
        <ion-button
          :disabled="ticket.pending.value"
          :aria-label="t('base.qrCards.ticket')"
          :title="t('base.qrCards.ticket')"
          :data-testid="`${props.testid}-ticket`"
          @click="printTicket"
        >
          <HubIcon
            slot="icon-only"
            name="ion:receipt-outline"
          />
        </ion-button>
        <slot name="actions" />
      </div>
    </template>
  </PaperModal>
</template>
