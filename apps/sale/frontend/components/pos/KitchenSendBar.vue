<script setup lang="ts">
// The send bar of the check, on «Check» and «Current order» while something waits (SALE-F20, hub#1017; Kitchen's
// KITCHEN-F18): the send icon with how many items go, named «Send order (N)», and, beside it, the rush flame. Armed,
// the button turns red, named «Send RUSH (N)», and the round goes urgent; a send disarms it. The page sends
// (`send`, with whether it is a rush) through Kitchen, after whatever the check is still saving: the tap is never
// refused, as a weight typed into a line is saved by the very tap that leaves its box (hub#4522). It stays pinned at
// the bottom of what scrolls in the check (PosCart's `pos-cart-middle`) while that leaves room for the tabs and a line;
// lower, it scrolls with them (hub#787).
import { HubIcon } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, shallowRef } from 'vue';

import { useT } from '../../composables/useT';

const props = defineProps<{ pending: number }>();
const emit = defineEmits<{ send: [rush: boolean] }>();

const t = useT();
const rush = shallowRef(false);
const name = computed(() =>
  rush.value ? t('sale.pos.kitchen.sendRush', { count: props.pending }) : t('sale.pos.kitchen.send', { count: props.pending }),
);

function send(): void {
  emit('send', rush.value);
  rush.value = false;
}
</script>

<template>
  <div class="pos-kitchen-bar">
    <button
      type="button"
      class="pos-kitchen-bar__rush"
      :class="{ 'pos-kitchen-bar__rush--on': rush }"
      :aria-pressed="rush ? 'true' : 'false'"
      :aria-label="$t('sale.pos.kitchen.rush')"
      :title="$t('sale.pos.kitchen.rush')"
      data-testid="pos-kitchen-rush"
      @click="rush = !rush"
    >
      <HubIcon :name="rush ? 'ion:alert-circle' : 'ion:alert-circle-outline'" />
    </button>
    <ion-button
      class="pos-kitchen-bar__send"
      :color="rush ? 'danger' : 'primary'"
      data-testid="pos-kitchen-send"
      :aria-label="name"
      :title="name"
      @click="send"
    >
      <HubIcon
        slot="start"
        name="lucide:send"
      />
      {{ pending }}
    </ion-button>
  </div>
</template>

<style scoped>
.pos-kitchen-bar {
  position: sticky;
  bottom: 0;
  z-index: 1;
  display: flex;
  flex: none;
  gap: 0.5rem;
  align-items: center;
  padding: 0.5rem 0.75rem;
  background: var(--ion-background-color, #fff);
  border-top: 1px solid var(--ion-border-color, #e6e3db);
}
/* Measured: pinned, the bar (67 px) leaves 141 px at this height, a whole line (139 px); in less it would sit on what the
   waiter came to read (hub#787). */
@container pos-cart-middle (max-height: 13rem) {
  .pos-kitchen-bar {
    position: static;
  }
}
.pos-kitchen-bar__rush {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 2.75rem;
  height: 2.75rem;
  font-size: 1.35rem;
  color: var(--ion-color-medium, #8b897f);
  background: transparent;
  border: 1px solid var(--ion-border-color, #e6e3db);
  border-radius: 10px;
  cursor: pointer;
}
.pos-kitchen-bar__rush--on {
  color: var(--ion-color-danger, #c5000f);
  border-color: var(--ion-color-danger, #c5000f);
}
.pos-kitchen-bar__send {
  flex: 1;
  min-width: 0;
  margin: 0;
}
</style>
