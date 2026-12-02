<script setup lang="ts">
// PickupShare (ONLINE_ORDER-F12): the pickup address, one for the business and never changing, to share as it is: copied
// beside it, its QR drawn on the device (as the tables' are) and, under it, printed on a card of the tables' sheet or
// downloaded as a PNG. Both wait while the QR is drawn; one that cannot be drawn is said instead of a blank square.
import { CopyField, InlineFeedback } from '@erplora/ui/components';
import { HubIcon, toastError, toastSuccess } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { saveFile } from '../../../../base/frontend/lib/download';
import { printRefusal, withReason } from '../../../../base/frontend/lib/print-paper';
import { pngBlob, useQrImages } from '../composables/useQrImages';
import { useQrPrint } from '../composables/useQrPrint';
import QrSheet from './QrSheet.vue';

const props = defineProps<{ url: string }>();

const { t } = useBaseI18n();
const { images, ready } = useQrImages(() => [props.url]);
const image = computed(() => images.value[props.url]);
const { holder, cards, printing, print: printCards } = useQrPrint(ready);
const waiting = computed(() => !image.value || printing.value);

async function print(): Promise<void> {
  const card = { key: 'pickup', url: props.url, title: t('online_order.pickup.title'), alt: t('online_order.share.alt') };
  try {
    await printCards([card], t('online_order.share.title'));
  } catch (error) {
    toastError(withReason(t('online_order.share.printFailed'), printRefusal(error, t)));
  }
}

async function download(): Promise<void> {
  await saveFile('pickup-qr.png', pngBlob(image.value!), t);
}
</script>

<template>
  <section
    class="settings-card"
    data-testid="online-order-pickup"
  >
    <h2
      class="settings-card__title"
      data-testid="online-order-pickup-title"
    >
      {{ t('online_order.share.title') }}
    </h2>
    <p class="settings-card__help">
      {{ t('online_order.share.hint') }}
    </p>
    <CopyField
      :value="url"
      testid="online-order-pickup"
      @copied="toastSuccess"
    />
    <InlineFeedback
      v-if="ready && !image"
      tone="danger"
      data-testid="online-order-pickup-qr-error"
      :heading="t('online_order.share.drawFailed')"
    />
    <img
      v-else-if="image"
      class="pickup-share__qr"
      :src="image"
      :alt="t('online_order.share.alt')"
      width="200"
      height="200"
      data-testid="online-order-pickup-qr"
    >
    <div class="pickup-share__actions">
      <ion-button
        fill="outline"
        data-testid="online-order-pickup-print"
        :disabled="waiting"
        :aria-label="t('online_order.share.print')"
        :title="t('online_order.share.print')"
        @click="print"
      >
        <HubIcon
          slot="icon-only"
          name="ion:qr-code-outline"
        />
      </ion-button>
      <ion-button
        fill="outline"
        data-testid="online-order-pickup-download"
        :disabled="waiting"
        :aria-label="t('online_order.share.download')"
        :title="t('online_order.share.download')"
        @click="download"
      >
        <HubIcon
          slot="icon-only"
          name="ion:download-outline"
        />
      </ion-button>
    </div>
    <div
      ref="holder"
      hidden
    >
      <QrSheet
        :cards="cards"
        :images="images"
      />
    </div>
  </section>
</template>

<style scoped>
.pickup-share__qr {
  display: block;
  margin: 16px auto 8px;
  background: #fff;
  border-radius: 8px;
}
.pickup-share__actions {
  display: flex;
  justify-content: center;
  gap: 8px;
}
</style>
