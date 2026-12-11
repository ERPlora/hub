<script setup lang="ts">
// The signal of a table whose order from its QR waits for the staff (ONLINE_ORDER-F05), on a tile of «Choose table»
// and on the table button: what it wraps blinks while nobody has tapped that table here, and the QR mark sits at its
// corner, an icon besides the colour. With reduced motion nothing blinks and the mark stays. Without a `label` the mark
// is hidden from a screen reader, as the button it wraps already says it.
import { HubIcon } from '@erplora/ui/shell';

defineProps<{ blink: boolean; waiting: boolean; label?: string | null }>();
</script>

<template>
  <span
    class="pos-waiting"
    :class="{ 'pos-waiting--blink': blink }"
  >
    <slot />
    <span
      v-if="waiting"
      class="pos-waiting__mark"
      data-testid="pos-waiting-mark"
      :role="label ? 'img' : undefined"
      :aria-label="label || undefined"
      :title="label || undefined"
      :aria-hidden="label ? undefined : 'true'"
    >
      <HubIcon name="ion:qr-code-outline" />
    </span>
  </span>
</template>

<style scoped>
.pos-waiting {
  position: relative;
  display: inline-flex;
}
.pos-waiting--blink {
  animation: pos-waiting-blink 1s ease-in-out infinite;
}
.pos-waiting__mark {
  position: absolute;
  top: -0.35rem;
  right: -0.45rem;
  display: grid;
  place-items: center;
  width: 1.15rem;
  height: 1.15rem;
  font-size: 0.75rem;
  color: var(--ion-color-danger-contrast, #fff);
  background: var(--ion-color-danger, #c5000f);
  border: 2px solid var(--ion-background-color, #fff);
  border-radius: 999px;
}
@keyframes pos-waiting-blink {
  50% {
    opacity: 0.3;
  }
}
@media (prefers-reduced-motion: reduce) {
  .pos-waiting--blink {
    animation: none;
  }
}
</style>
