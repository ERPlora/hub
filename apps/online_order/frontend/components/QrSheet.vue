<script setup lang="ts">
// QrSheet (ONLINE_ORDER-F02, F12): the paper QR codes are printed on, three cards to a row, each one to cut out along
// its dashed edge and leave where it is scanned: «Scan to order», the QR, what it opens (a table's number, «Pickup»)
// and its detail (the table's zone). Only the cards with a drawn QR are on it. Black on white whatever the theme, so
// every phone reads the print.
import { computed } from 'vue';

import type { QrCard } from '../composables/useQrPrint';

const props = defineProps<{
  cards: readonly QrCard[];
  /** The drawn QR of each address (`useQrImages`). */
  images: Readonly<Record<string, string>>;
}>();

const printed = computed(() =>
  props.cards.flatMap((card) => {
    const image = props.images[card.url];
    return image ? [{ card, image }] : [];
  }),
);
</script>

<template>
  <section
    class="qr-sheet"
    data-testid="online-order-qr-sheet"
  >
    <article
      v-for="{ card, image } in printed"
      :key="card.key"
      class="qr-sheet__card"
      data-testid="online-order-qr-sheet-card"
    >
      <p class="qr-sheet__scan">
        {{ $t('online_order.sheet.scan') }}
      </p>
      <img
        class="qr-sheet__code"
        :src="image"
        :alt="card.alt"
      >
      <p class="qr-sheet__table">
        {{ card.title }}
      </p>
      <p
        v-if="card.detail"
        class="qr-sheet__zone"
      >
        {{ card.detail }}
      </p>
    </article>
  </section>
</template>

<style scoped>
@page online-order-qr-sheet {
  size: A4;
  margin: 12mm;
}

.qr-sheet {
  page: online-order-qr-sheet;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 4mm;
  color: #000;
  background: #fff;
  font-family: sans-serif;
}

.qr-sheet__card {
  break-inside: avoid;
  padding: 5mm 3mm;
  border: 0.3mm dashed #000;
  text-align: center;
}

.qr-sheet__card p {
  margin: 0;
}

.qr-sheet__scan,
.qr-sheet__zone {
  font-size: 11pt;
}

.qr-sheet__code {
  display: block;
  width: 45mm;
  height: 45mm;
  margin: 2mm auto;
}

.qr-sheet__table {
  font-size: 18pt;
  font-weight: 700;
}
</style>
