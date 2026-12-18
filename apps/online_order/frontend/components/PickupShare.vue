<script setup lang="ts">
// PickupShare (ONLINE_ORDER-F12, F13): the order-ahead address, for pickup and delivery, one for the business and never
// changing, to copy as it is; its QR, by the card's title, opens in the window every QR of the Hub opens.
import { CopyField } from '@erplora/ui/components';
import { HubIcon, toastSuccess } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { shallowRef } from 'vue';

import QrCardsWindow from '../../../../base/frontend/components/QrCardsWindow.vue';
import QrShareActions from '../../../../base/frontend/components/QrShareActions.vue';

defineProps<{ url: string }>();

const QR = '/api/online_order/pickup/qr';
const showing = shallowRef(false);
</script>

<template>
  <section
    class="settings-card"
    data-testid="online-order-pickup"
  >
    <div class="ion-display-flex ion-align-items-center ion-justify-content-between">
      <h2
        class="settings-card__title"
        data-testid="online-order-pickup-title"
      >
        {{ $t('online_order.share.title') }}
      </h2>
      <ion-button
        fill="clear"
        data-testid="online-order-pickup-qr"
        :aria-label="$t('online_order.share.qr')"
        :title="$t('online_order.share.qr')"
        @click="showing = true"
      >
        <HubIcon
          slot="icon-only"
          name="ion:qr-code-outline"
        />
      </ion-button>
    </div>
    <p class="settings-card__help">
      {{ $t('online_order.share.hint') }}
    </p>
    <CopyField
      :value="url"
      testid="online-order-pickup"
      @copied="toastSuccess"
    />
    <QrCardsWindow
      v-model:open="showing"
      source="online_order.pickup.cards"
      :title="$t('online_order.share.qr')"
      testid="online-order-pickup-qr"
    >
      <template #actions>
        <QrShareActions
          :url="url"
          :qr="{ png: `${QR}?format=png`, svg: `${QR}?format=svg` }"
          testid="online-order-pickup-qr"
        />
      </template>
    </QrCardsWindow>
  </section>
</template>
