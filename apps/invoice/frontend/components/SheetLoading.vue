<script setup lang="ts">
// The shape of a sheet with grey lines while its document is read.
import { IonSkeletonText } from '@ionic/vue';

import './quote-sheet.css';

defineProps<{ testid: string }>();

const WIDTHS = [40, 30, 90, 70, 100, 100, 100, 60];
</script>

<template>
  <article
    class="sheet-paper sheet-paper--loading"
    :data-testid="testid"
  >
    <ion-skeleton-text
      v-for="(width, index) in WIDTHS"
      :key="index"
      animated
      :style="{ width: `${width}%` }"
    />
  </article>
</template>
