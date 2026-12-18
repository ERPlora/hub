<script setup lang="ts">
// «Send the receipt by email» of a sale's document window (SALE-F45): only its icon, there while Sales' settings have
// «Send the receipt by email» on. Its window is mounted at the first press, so the emails of the sale are read only
// once someone wants to send one. Mount it only while the document window is open.
import { useLive } from '@erplora/ui/sdk';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, shallowRef } from 'vue';

import '../../operations/settings';
import ReceiptEmailDialog from './ReceiptEmailDialog.vue';

defineProps<{
  saleId: string;
  /** «DUPLICATE» on the paper it carries, as on the window's. */
  duplicate: boolean;
}>();

const settings = useLive('sale.pos_settings.get', {});
const offered = computed(() => settings.data.value?.enable_receipt_email === true);
const asked = shallowRef(false);
const open = shallowRef(false);

function ask(): void {
  asked.value = true;
  open.value = true;
}
</script>

<template>
  <template v-if="offered">
    <ion-button
      expand="block"
      fill="outline"
      :aria-label="$t('sale.document.email.send')"
      :title="$t('sale.document.email.send')"
      data-testid="sale-document-email"
      @click="ask"
    >
      <HubIcon
        slot="icon-only"
        name="ion:mail-outline"
      />
    </ion-button>
    <ReceiptEmailDialog
      v-if="asked"
      v-model:open="open"
      :sale-id="saleId"
      :duplicate="duplicate"
    />
  </template>
</template>
