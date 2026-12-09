<script setup lang="ts">
// PickupShare (ONLINE_ORDER-F12, F13): the order-ahead address, for pickup and delivery, one for the business and never
// changing, to share as it is, with its QR printed on a card of the tables' sheet or downloaded as a PNG.
import QrShare from '../../../../base/frontend/components/QrShare.vue';

defineProps<{ url: string }>();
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
      {{ $t('online_order.share.title') }}
    </h2>
    <p class="settings-card__help">
      {{ $t('online_order.share.hint') }}
    </p>
    <QrShare
      :url="url"
      :scan="$t('online_order.sheet.scan')"
      :label="$t('online_order.pickup.title')"
      :paper-title="$t('online_order.share.title')"
      :alt="$t('online_order.share.alt')"
      :file-name="`${$t('online_order.share.file')}.png`"
      testid="online-order-pickup"
      sheet-testid="online-order-qr-sheet"
    />
  </section>
</template>
