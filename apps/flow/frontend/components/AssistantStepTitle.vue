<script setup lang="ts">
// The line of a closed «Ask the assistant» (FLOW-F37): the step by its kind, as the other steps are named, and beneath
// it the start of what it asks, cut at two lines by the card, whole on hover; it is read and changed whole with the step open.
import { HubIcon } from '@erplora/ui/shell';

defineProps<{
  /** What it asks, its data in words; empty while it is open or nothing is asked yet. */
  prompt: string;
}>();
</script>

<template>
  <span class="flow-card__title"><HubIcon name="ion:sparkles-outline" /> {{ $t('flow.steps.add.assistant') }}</span>
  <span
    v-if="prompt"
    class="flow-card__hint flow-card__excerpt"
    data-testid="flow-step-prompt"
    :title="prompt"
  >{{ prompt }}</span>
</template>

<style scoped src="./spine.css"></style>
