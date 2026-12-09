<script setup lang="ts">
// The chat page's card of the settings: open (with an account saved) or closed, said with words; while open, its address
// to copy and its QR to print for the counter, a table or the shop window, or to download.
import { StatusPill } from '@erplora/ui/components';

import QrShare from '../../../../base/frontend/components/QrShare.vue';

defineProps<{
  open: boolean;
  url: string;
  businessName: string;
  logoUrl: string;
}>();
</script>

<template>
  <section
    class="settings-card"
    data-testid="chat-page-card"
  >
    <div class="chat-page-card__head">
      <h2 class="settings-card__title">
        {{ $t('chat.page.title') }}
      </h2>
      <StatusPill
        data-testid="chat-page-status"
        size="sm"
        :tone="open ? 'success' : 'warning'"
        :label="open ? $t('chat.page.open') : $t('chat.page.closed')"
        dot
      />
    </div>
    <QrShare
      v-if="open"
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

<style scoped>
.chat-page-card__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
</style>
