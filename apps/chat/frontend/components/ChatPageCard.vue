<script setup lang="ts">
// The chat page's card of the settings: the switch that opens it to customers or closes it, with its state said under
// it, and the page's address to copy; its QR, by the card's title, opens in the window every QR of the Hub opens.
import { CopyField } from '@erplora/ui/components';
import { HubIcon, toastSuccess } from '@erplora/ui/shell';
import { IonButton, IonToggle } from '@ionic/vue';
import { shallowRef } from 'vue';

import QrCardsWindow from '../../../../base/frontend/components/QrCardsWindow.vue';
import QrShareActions from '../../../../base/frontend/components/QrShareActions.vue';

defineProps<{
  open: boolean;
  url: string;
}>();
const emit = defineEmits<{ 'update:open': [open: boolean] }>();

const QR = '/api/chat/page/qr';
const showing = shallowRef(false);
</script>

<template>
  <section
    class="settings-card"
    data-testid="chat-page-card"
  >
    <div class="ion-display-flex ion-align-items-center ion-justify-content-between">
      <h2 class="settings-card__title">
        {{ $t('chat.page.title') }}
      </h2>
      <ion-button
        fill="clear"
        data-testid="chat-page-qr"
        :aria-label="$t('chat.page.qr')"
        :title="$t('chat.page.qr')"
        @click="showing = true"
      >
        <HubIcon
          slot="icon-only"
          name="ion:qr-code-outline"
        />
      </ion-button>
    </div>
    <ion-toggle
      data-testid="chat-page-toggle"
      justify="space-between"
      :checked="open"
      @ion-change="emit('update:open', $event.detail.checked)"
    >
      {{ $t('chat.page.switch') }}
    </ion-toggle>
    <p
      class="settings-card__help"
      data-testid="chat-page-status"
    >
      {{ open ? $t('chat.page.open') : $t('chat.page.closed') }}
    </p>
    <CopyField
      :value="url"
      testid="chat-page"
      @copied="toastSuccess"
    />
    <QrCardsWindow
      v-model:open="showing"
      source="chat.page.cards"
      :title="$t('chat.page.qr')"
      testid="chat-page-qr"
    >
      <template #actions>
        <QrShareActions
          :url="url"
          :qr="{ png: `${QR}?format=png`, svg: `${QR}?format=svg` }"
          testid="chat-page-qr"
        />
      </template>
    </QrCardsWindow>
  </section>
</template>
