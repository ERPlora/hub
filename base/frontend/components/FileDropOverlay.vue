<script setup lang="ts">
// Laid at the end of the page, over its header, content and tab bar, it stays put while the list scrolls.
import { HubIcon } from '@erplora/ui/shell';

defineProps<{ zone: HTMLElement | null; heading: string; hint?: string; testid?: string }>();
</script>

<template>
  <Teleport
    v-if="zone"
    :to="zone"
  >
    <div
      class="file-drop ep-glass"
      :data-testid="testid"
    >
      <HubIcon name="ion:cloud-upload-outline" />
      <strong>{{ heading }}</strong>
      <span v-if="hint">{{ hint }}</span>
    </div>
  </Teleport>
</template>

<style scoped>
.file-drop {
  position: absolute;
  inset: 8px;
  z-index: 20;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 10px;
  padding: 16px;
  border: 2px dashed var(--ep-primary-text);
  border-radius: var(--ep-radius-lg);
  text-align: center;
  pointer-events: none;
}
.file-drop > ion-icon {
  color: var(--ep-primary-text);
  font-size: 48px;
}
.file-drop strong {
  font-size: 1.125rem;
}
.file-drop span {
  color: var(--ep-text-muted);
}
</style>
