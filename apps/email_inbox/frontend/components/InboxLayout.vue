<script setup lang="ts">
// The inbox's zones inside AppPage's fill stack: the accounts at the side and the conversations taking the rest, each
// its own height chain so the list scrolls inside; one column on a phone. What is open (a conversation, the new email)
// is a third zone beside the list when the page is wide enough and the whole page otherwise, by the page's own width:
// the docked assistant narrows it. The list stays mounted under it, as it was left, and what is open keeps its place.
// `alone`: no list to put it beside (no account the person sees), so what is open always takes the whole page.
import { ref } from 'vue';

import { useWideBox } from '../composables/useWideBox';

/** The page's width from which the list and what is open fit side by side (a desk, with the side menu). */
const THREE_ZONES = 1000;

defineProps<{ open: boolean; alone?: boolean }>();
defineSlots<{ accounts?: () => unknown; default?: () => unknown; pane?: (props: { wide: boolean }) => unknown }>();

const box = ref<HTMLElement | null>(null);
const wide = useWideBox(box, THREE_ZONES);
</script>

<template>
  <div
    ref="box"
    class="ei-layout page-fill"
    :class="{ 'ei-layout--three': open && wide && !alone, 'ei-layout--page': open && (!wide || alone) }"
    data-testid="email-inbox-layout"
  >
    <div
      v-if="!alone"
      v-show="!open || wide"
      class="ei-layout__side"
    >
      <slot name="accounts" />
    </div>
    <div
      v-if="!alone"
      v-show="!open || wide"
      class="ei-layout__main page-fill"
    >
      <slot />
    </div>
    <div
      v-if="open"
      class="ei-layout__pane"
    >
      <slot
        name="pane"
        :wide="wide && !alone"
      />
    </div>
  </div>
</template>

<style scoped>
.ei-layout {
  gap: 12px;
}
.ei-layout__main {
  gap: 8px;
}
.ei-layout__pane {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}
@media (min-width: 641px) {
  .ei-layout {
    display: grid;
    grid-template-columns: minmax(13rem, 15.5rem) minmax(0, 1fr);
    align-items: stretch;
  }
  .ei-layout--three {
    grid-template-columns: minmax(12rem, 14rem) minmax(18rem, 22rem) minmax(0, 1fr);
  }
  .ei-layout--page {
    grid-template-columns: minmax(0, 1fr);
  }
  .ei-layout__side {
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  .ei-layout__main {
    min-height: 0;
  }
  /* What is open scrolls inside, as the list does; beside the list, in a zone of its own. */
  .ei-layout__pane {
    overflow-y: auto;
  }
  .ei-layout--three .ei-layout__pane {
    padding: 16px;
    border: 1px solid var(--ep-border);
    border-radius: var(--ep-radius-lg);
    background: var(--ion-background-color);
  }
}
@media (max-width: 640px) {
  .ei-layout__main {
    height: auto;
    flex: 1 0 auto;
  }
  .ei-layout__pane {
    flex: 1 0 auto;
  }
}
</style>
