<script setup lang="ts">
// A name with the dot of its colour before it, as the tags show in their list and on the card. A colour stored
// before the form offered the theme's colours gets a plain grey dot. The dot is decoration: the name is what is read.
import { computed } from 'vue';

import { isThemeColor } from '../lib/colors';

const props = defineProps<{ color: string }>();

const tone = computed(() => (isThemeColor(props.color) ? `customer-color-dot--${props.color}` : undefined));
</script>

<template>
  <span class="customer-color">
    <span
      class="customer-color-dot"
      :class="tone"
      aria-hidden="true"
    />
    <slot />
  </span>
</template>

<style scoped>
.customer-color {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
}

.customer-color-dot {
  width: 0.75rem;
  height: 0.75rem;
  border-radius: 50%;
  background: var(--ion-color-medium);
  flex: none;
}

.customer-color-dot--primary { background: var(--ion-color-primary); }
.customer-color-dot--secondary { background: var(--ion-color-secondary); }
.customer-color-dot--tertiary { background: var(--ion-color-tertiary); }
.customer-color-dot--success { background: var(--ion-color-success); }
.customer-color-dot--warning { background: var(--ion-color-warning); }
.customer-color-dot--danger { background: var(--ion-color-danger); }
.customer-color-dot--medium { background: var(--ion-color-medium); }
.customer-color-dot--dark { background: var(--ion-color-dark); }
</style>
