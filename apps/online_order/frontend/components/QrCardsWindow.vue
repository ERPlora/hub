<script setup lang="ts">
// The window of the tables' QR cards before they leave (ONLINE_ORDER-F02): one table's, from «View QR» of its row, or
// the sheet of the list, from «Print sheet» (`tableIds` null: every table). It shows the page the server makes, the one
// the PDF is printed from: one table's card alone, in a window as narrow as a receipt's, or the A4 sheet. Under it,
// buttons that are only their icon: «Download PDF» saves the PDF of the same tables and «Print on A4» prints the page
// itself, both once the page has come; one table's card also goes to the receipt printer, and the notice names the
// printer as Sales' does. A print that fails says so.
import { PaperModal } from '@erplora/ui/components';
import { useCommand, useLiveClient } from '@erplora/ui/sdk';
import { HubIcon, toastError } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, shallowRef, useTemplateRef, watch } from 'vue';

import '../operations/qr-cards';
import PageFrame from '../../../../base/frontend/components/PageFrame.vue';
import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { printRefusal, withReason } from '../../../../base/frontend/lib/print-paper';
import { sayQueued } from '../../../../base/frontend/lib/print-queued';
import { useFileDownload } from '../../../../base/frontend/lib/server-file';

const PAGE = '/api/online_order/qr_codes/page';

const props = defineProps<{
  /** The tables whose cards it shows, by id; null: every table with a QR. */
  tableIds: readonly string[] | null;
  /** The window's name: «QR of table 4», «QR codes of the tables». */
  title: string;
}>();
const open = defineModel<boolean>('open', { required: true });

const { t } = useBaseI18n();
const client = useLiveClient();
const paper = useTemplateRef<InstanceType<typeof PageFrame>>('paper');

const asked = computed(() => (props.tableIds ? { table_ids: [...props.tableIds] } : {}));
/** The one table the window holds, if it holds one: its card shows alone and also goes to the receipt printer. */
const lone = computed(() => (props.tableIds?.length === 1 ? props.tableIds[0] : null));
const src = computed(() => {
  const query = new URLSearchParams((props.tableIds ?? []).map((id) => ['table_ids', id])).toString();
  return query ? `${PAGE}?${query}` : PAGE;
});

/** The page has come into its frame: there is something to print and to download. */
const ready = shallowRef(false);
watch([open, src], () => (ready.value = false));

const pdf = useFileDownload('online_order.qrCodes.downloadFailed');
function download(): void {
  void pdf.download(() => client.api.call('online_order.qr_code.pdf', asked.value));
}

const ticket = useCommand('online_order.qr_code.print');
async function printTicket(): Promise<void> {
  if (!lone.value) return;
  try {
    sayQueued(await ticket.run({ id: lone.value }), t);
  } catch (error) {
    toastError(error instanceof Error && error.message ? error.message : t('online_order.qrCodes.printFailed'));
  }
}

const printing = shallowRef(false);
async function print(): Promise<void> {
  printing.value = true;
  try {
    await paper.value?.print();
  } catch (error) {
    toastError(withReason(t('online_order.qrCodes.printFailed'), printRefusal(error, t)));
  } finally {
    printing.value = false;
  }
}
</script>

<template>
  <PaperModal
    v-model:open="open"
    :sheet="!lone"
    :label="props.title"
    testid="online-order-qr-window"
  >
    <PageFrame
      ref="paper"
      :src="src"
      :title="props.title"
      marker=".qr-sheet"
      :fit="Boolean(lone)"
      testid="online-order-qr-window-page"
      @ready="ready = true"
    />
    <template #footer>
      <div class="ep-paper-modal__actions">
        <ion-button
          fill="outline"
          :disabled="!ready || pdf.preparing.value"
          :aria-label="$t('online_order.qrCodes.window.download')"
          :title="$t('online_order.qrCodes.window.download')"
          data-testid="online-order-qr-window-download"
          @click="download"
        >
          <HubIcon
            slot="icon-only"
            name="ion:download-outline"
          />
        </ion-button>
        <ion-button
          :disabled="!ready || printing"
          :aria-label="$t('online_order.qrCodes.window.print')"
          :title="$t('online_order.qrCodes.window.print')"
          data-testid="online-order-qr-window-print"
          @click="print"
        >
          <HubIcon
            slot="icon-only"
            name="lucide:printer"
          />
        </ion-button>
        <ion-button
          v-if="lone"
          :disabled="ticket.pending.value"
          :aria-label="$t('online_order.qrCodes.window.ticket')"
          :title="$t('online_order.qrCodes.window.ticket')"
          data-testid="online-order-qr-window-ticket"
          @click="printTicket"
        >
          <HubIcon
            slot="icon-only"
            name="ion:receipt-outline"
          />
        </ion-button>
      </div>
    </template>
  </PaperModal>
</template>
