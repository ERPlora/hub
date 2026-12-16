<script setup lang="ts">
// The chat page's card of the settings: the switch that opens it to customers or closes it, with its state said under
// it, and the page's address to copy and its QR to print for the counter, a table or the shop window, or to download.
import { IonToggle } from '@ionic/vue';

import QrShare from '../../../../base/frontend/components/QrShare.vue';

defineProps<{
  open: boolean;
  url: string;
  businessName: string;
  logoUrl: string;
}>();
const emit = defineEmits<{ 'update:open': [open: boolean] }>();
</script>

<template>
  <section
    class="settings-card"
    data-testid="chat-page-card"
  >
    <h2 class="settings-card__title">
      {{ $t('chat.page.title') }}
    </h2>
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
    <QrShare
      :url="url"
      :scan="$t('chat.page.scan')"
      :label="businessName"
      :logo="logoUrl || undefined"
      :paper-title="$t('chat.page.title')"
      :alt="$t('chat.page.qrAlt')"
      :file-name="`${$t('chat.page.qrFile')}.png`"
      testid="chat-page"
      sheet-testid="chat-qr-sheet"
    />
  </section>
</template>
