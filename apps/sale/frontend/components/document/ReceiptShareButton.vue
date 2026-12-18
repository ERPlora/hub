<script setup lang="ts">
// «Share» in the footer of a sale's document window (SALE-F44), only while Sales' «Share the receipt» setting is on:
// the receipt as a PDF (`sale.sale.pdf`) to the device's share menu, or downloaded where it cannot share files
// (`useFileShare`). Mount it only while the window is open: it follows the settings as long as it lives.
import { useLive, useLiveClient } from '@erplora/ui/sdk';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonSpinner } from '@ionic/vue';

import { useFileShare } from '../../../../../base/frontend/lib/server-file';

const props = defineProps<{
  saleId: string;
  /** «DUPLICATE» on the paper: every share from Sales; the till's first paper after charging is the original. */
  duplicate: boolean;
}>();

const settings = useLive('sale.pos_settings.get', {});
const client = useLiveClient();
const pdf = useFileShare('sale.document.shareFailed');

function share(): void {
  void pdf.download(() => client.api.call('sale.sale.pdf', { sale_id: props.saleId, duplicate: props.duplicate }));
}
</script>

<template>
  <ion-button
    v-if="settings.data.value?.enable_receipt_share"
    expand="block"
    fill="outline"
    :disabled="pdf.preparing.value"
    :aria-label="$t('sale.document.share')"
    :title="$t('sale.document.share')"
    data-testid="sale-document-share"
    @click="share"
  >
    <ion-spinner
      v-if="pdf.preparing.value"
      slot="icon-only"
      name="crescent"
    />
    <HubIcon
      v-else
      slot="icon-only"
      name="ion:share-social-outline"
    />
  </ion-button>
</template>
