<script setup lang="ts">
import { HubIcon } from '@erplora/ui/shell';

defineProps<{ label: string }>();
</script>

<template>
  <button
    type="button"
    class="flow-icon-btn"
    :aria-label="label"
    :title="label"
  >
    <HubIcon name="ion:close-outline" />
  </button>
</template>
