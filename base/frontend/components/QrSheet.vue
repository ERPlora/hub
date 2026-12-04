<script setup lang="ts">
// The paper QR codes are printed on, three cards to a row, each one to cut out along its dashed edge and leave where it
// is scanned: the business's logo if given, the line that says what scanning does, the QR, what it opens and its
// detail. Only the cards with a drawn QR are on it. Black on white whatever the theme, so every phone reads the print.
import { computed } from 'vue';

import type { QrCard } from '../lib/qr-print';

const props = defineProps<{
  cards: readonly QrCard[];
  /** The drawn QR of each address (`useQrImages`). */
  images: Readonly<Record<string, string>>;
  /** What scanning does («Scan to order»), above the QR of every card. */
  scan: string;
  testid: string;
  logo?: string;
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
    :data-testid="testid"
  >
    <article
      v-for="{ card, image } in printed"
      :key="card.key"
      class="qr-sheet__card"
      :data-testid="`${testid}-card`"
    >
      <img
        v-if="logo"
        class="qr-sheet__logo"
        :src="logo"
        alt=""
      >
      <p class="qr-sheet__scan">
        {{ scan }}
      </p>
      <img
        class="qr-sheet__code"
        :src="image"
        :alt="card.alt"
      >
      <p class="qr-sheet__title">
        {{ card.title }}
      </p>
      <p
        v-if="card.detail"
        class="qr-sheet__detail"
      >
        {{ card.detail }}
      </p>
    </article>
  </section>
</template>

<style scoped>
@page qr-sheet {
  size: A4;
  margin: 12mm;
}

.qr-sheet {
  page: qr-sheet;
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

.qr-sheet__logo {
  display: block;
  max-width: 30mm;
  max-height: 15mm;
  margin: 0 auto 2mm;
  object-fit: contain;
}

.qr-sheet__scan,
.qr-sheet__detail {
  font-size: 11pt;
}

.qr-sheet__code {
  display: block;
  width: 45mm;
  height: 45mm;
  margin: 2mm auto;
}

.qr-sheet__title {
  font-size: 18pt;
  font-weight: 700;
}
</style>
