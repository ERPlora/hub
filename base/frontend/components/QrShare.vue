<script setup lang="ts">
// A public address of the business to share as it is: copied beside it, its QR drawn on the device and, under it,
// printed on a card to cut out or downloaded as a PNG. Both wait while the QR is drawn or printed; one that cannot be
// drawn is said instead of a blank square.
import { CopyField, InlineFeedback } from '@erplora/ui/components';
import { HubIcon, toastError, toastSuccess } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed } from 'vue';

import { saveFile } from '../lib/download';
import { useBaseI18n } from '../lib/i18n';
import { printRefusal, withReason } from '../lib/print-paper';
import { pngBlob, useQrImages } from '../lib/qr-images';
import { useQrPrint } from '../lib/qr-print';
import QrSheet from './QrSheet.vue';

const props = defineProps<{
  url: string;
  /** What scanning does, printed above the QR («Scan to order»). */
  scan: string;
  /** What the QR opens, printed under it («Pickup», the business's name). */
  label: string;
  /** The business's logo, printed on top of the card. */
  logo?: string;
  paperTitle: string;
  alt: string;
  fileName: string;
  testid: string;
  sheetTestid: string;
}>();

const { t } = useBaseI18n();
const { images, ready } = useQrImages(() => [props.url]);
const image = computed(() => images.value[props.url]);
const { holder, cards, printing, print: printCards } = useQrPrint(ready);
const waiting = computed(() => !image.value || printing.value);

async function print(): Promise<void> {
  try {
    await printCards([{ key: props.url, url: props.url, title: props.label, alt: props.alt }], props.paperTitle);
  } catch (error) {
    toastError(withReason(t('base.qrShare.printFailed'), printRefusal(error, t)));
  }
}

async function download(): Promise<void> {
  await saveFile(props.fileName, pngBlob(image.value!), t);
}
</script>

<template>
  <div>
    <CopyField
      :value="url"
      :testid="testid"
      @copied="toastSuccess"
    />
    <InlineFeedback
      v-if="ready && !image"
      tone="danger"
      :data-testid="`${testid}-qr-error`"
      :heading="t('base.qrShare.drawFailed')"
    />
    <div class="ion-text-center ion-margin-top">
      <img
        v-if="image"
        class="ion-display-inline-block"
        :src="image"
        :alt="alt"
        width="200"
        height="200"
        :data-testid="`${testid}-qr`"
      >
      <div>
        <ion-button
          fill="outline"
          :data-testid="`${testid}-print`"
          :disabled="waiting"
          :aria-label="t('base.qrShare.print')"
          :title="t('base.qrShare.print')"
          @click="print"
        >
          <HubIcon
            slot="icon-only"
            name="ion:qr-code-outline"
          />
        </ion-button>
        <ion-button
          fill="outline"
          :data-testid="`${testid}-download`"
          :disabled="waiting"
          :aria-label="t('base.qrShare.download')"
          :title="t('base.qrShare.download')"
          @click="download"
        >
          <HubIcon
            slot="icon-only"
            name="ion:download-outline"
          />
        </ion-button>
      </div>
    </div>
    <div
      ref="holder"
      hidden
    >
      <QrSheet
        :cards="cards"
        :images="images"
        :scan="scan"
        :logo="logo"
        :testid="sheetTestid"
      />
    </div>
  </div>
</template>
