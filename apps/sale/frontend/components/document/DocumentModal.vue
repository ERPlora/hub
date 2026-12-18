<script setup lang="ts">
// The window of a sale's document (SALE-F29; the old `renderDocumentModal`), opened from Sales (a row,
// «Document») and by the till right after charging:
//   <DocumentModal v-model:open="showing" :sale-id="saleId" :duplicate="false" />
// The window is the library's paper window (`PaperModal`): no header, the paper on a light background, a floating ✕
// and here, in one row of the footer, the print button and, while Sales' settings ask for them, «Share»
// (`ReceiptShareButton`, SALE-F44) and «Send the receipt by email» (`ReceiptEmail`, SALE-F45). The paper is only there
// while the window is open: nothing is
// subscribed while it is closed. Every print from Sales is a «DUPLICATE» (the default); the till passes
// `false` for the first paper after charging. «Print» asks the printing queue first (`sale.sale.print`,
// PRINTING-F08): queued, a toast names the printer; not queued (Printing off, no receipt printer, a fiscal
// document pending) or the queue out of reach, the device prints the screen's paper (`printPaper`: inside the
// installed app, its print screen, hub#455), titled with the document's number; a failure says so, with the app's
// reason when it gives one. On a device Printing leaves the bill and the receipt off (PRINTING-F26) there is no print
// button but a note that they print at the main till, and Printing's refusal, if a print still gets there, is said as
// it is: the device prints nothing.
// The till passes the appointment the sale comes from (`appointmentId`): then the footer also offers to book the
// next appointment, while Appointments' settings ask for it (`useRebooking`); Sales' windows pass none.
import { InlineFeedback, PaperModal } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { HubIcon, toastError } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { shallowRef, toRef, watch } from 'vue';

import { useT } from '../../composables/useT';
import { useRebooking } from '../../composables/pos/useRebooking';
import { leftToTheMainTill, useReceiptsHere } from '../../composables/useReceiptsHere';
import { queuedForPrinting } from '../../lib/print-queue';
import { printRefusal, withReason } from '../../../../../base/frontend/lib/print-paper';
import { printPaper } from '../../../../../base/frontend/lib/print';
import ReceiptEmail from './ReceiptEmail.vue';
import ReceiptShareButton from './ReceiptShareButton.vue';
import SaleDocument from './SaleDocument.vue';

const props = withDefaults(
  defineProps<{
    saleId: string | null;
    /** «DUPLICATE» on the paper (every print from Sales). */
    duplicate?: boolean;
    /** The appointment the sale comes from (a charge from the agenda), once all of it was charged. */
    appointmentId?: string | null;
  }>(),
  { duplicate: true, appointmentId: null },
);

const open = defineModel<boolean>('open', { required: true });

const t = useT();
const rebooking = useRebooking(open, toRef(props, 'appointmentId'));
const receiptsHere = useReceiptsHere();

/** The painted paper, once there is one, and its number: what the print button prints, and the print's title. */
const paper = shallowRef<HTMLElement | null>(null);
const title = shallowRef('');

function painted(element: HTMLElement, number: string): void {
  paper.value = element;
  title.value = number;
}

// Closed, or another sale asked: the old paper is not this one's (the new one says `ready` again).
watch([open, () => props.saleId], ([now], [, before]) => {
  if (!now || props.saleId !== before) paper.value = null;
});

const queue = useCommand('sale.sale.print');
/** A print on its way: a second press waits for it. */
const sending = shallowRef(false);

async function print(): Promise<void> {
  const element = paper.value;
  const saleId = props.saleId;
  if (!element || !saleId || sending.value) return;
  sending.value = true;
  try {
    const send = () => queue.run({ sale_id: saleId, duplicate: props.duplicate });
    if (await queuedForPrinting(send, t)) return;
    // Not queued: the device prints the screen's paper (inside the app, its print screen, hub#455).
    await printPaper(element, { title: title.value });
  } catch (failure) {
    toastError(leftToTheMainTill(failure) ? failure.message : withReason(t('sale.document.printFailed'), printRefusal(failure, t)));
  } finally {
    sending.value = false;
  }
}
</script>

<template>
  <PaperModal
    v-model:open="open"
    class="sale-doc-modal"
    :label="$t('sale.document.title')"
    testid="sale-document"
  >
    <SaleDocument
      v-if="saleId"
      :sale-id="saleId"
      :duplicate="duplicate"
      @ready="painted"
      @failed="paper = null"
    />
    <template #footer>
      <div
        class="ep-paper-modal__actions"
        data-testid="sale-document-actions"
      >
        <ion-button
          v-if="receiptsHere"
          expand="block"
          :disabled="!paper || sending"
          :aria-label="$t('sale.document.print')"
          :title="$t('sale.document.print')"
          data-testid="sale-document-print"
          @click="print"
        >
          <HubIcon
            slot="icon-only"
            name="ion:receipt-outline"
          />
        </ion-button>
        <ReceiptShareButton
          v-if="saleId"
          :sale-id="saleId"
          :duplicate="duplicate"
        />
        <ReceiptEmail
          v-if="saleId"
          :sale-id="saleId"
          :duplicate="duplicate"
        />
      </div>
      <InlineFeedback
        v-if="!receiptsHere"
        class="sale-doc-modal__note"
        tone="info"
        icon="information-circle-outline"
        data-testid="sale-document-print-elsewhere"
      >
        {{ $t('sale.document.printElsewhere') }}
      </InlineFeedback>
      <ion-button
        v-if="rebooking.offers.value"
        class="sale-doc-modal__book-next"
        fill="outline"
        data-testid="sale-document-book-next"
        @click="rebooking.bookNext"
      >
        {{ $t('sale.document.bookNext') }}
      </ion-button>
    </template>
  </PaperModal>
</template>

<style>
/* Not scoped: Ionic moves the modal to the app root. The window itself is `PaperModal`'s; here only what a sale's paper
   and its footer add. */
ion-modal.sale-doc-modal .sale-receipt {
  box-shadow: 0 1px 6px rgba(0, 0, 0, 0.12);
}
ion-modal.sale-doc-modal .sale-doc-modal__book-next {
  display: block;
  margin-top: 8px;
}
ion-modal.sale-doc-modal .ep-paper-modal__actions:not(:empty) + .sale-doc-modal__note {
  margin-top: 8px;
}
</style>
