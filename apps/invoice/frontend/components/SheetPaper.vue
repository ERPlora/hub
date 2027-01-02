<script setup lang="ts">
// The paper of a quote's or a manual invoice's sheet, in the colour of its template as its A4 (INVOICE-F39); without one,
// in the theme's.
import type { PublicLookOut } from '../../../../frontend/generated/operation-types/invoice';
import './quote-sheet.css';

defineProps<{ look?: PublicLookOut }>();
</script>

<template>
  <article
    class="sheet-paper"
    :class="{ 'sheet-paper--look': look?.color }"
    :style="{ '--invoice-paper-color': look?.color || undefined }"
  >
    <slot />
  </article>
</template>
