<script setup lang="ts">
// What the person does on a WiFi printer's button for it to give out its own network (PRINTING-F27), in order.
import { useT } from '../composables/useT';

const STEPS = ['off', 'on', 'once', 'again', 'setUp'].map((key) => `printing.setUp.wifi.buttonSteps.${key}`);

const t = useT();
</script>

<template>
  <div class="ep-prose">
    <ol>
      <li
        v-for="step in STEPS"
        :key="step"
      >
        {{ t(step) }}
      </li>
    </ol>
  </div>
</template>
