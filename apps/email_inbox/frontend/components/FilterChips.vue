<script setup lang="ts">
// The filters applied to the inbox's list, each in its chip with the cross that takes it off, and «Clear filters».
import { HubIcon } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';

defineProps<{ chips: readonly { key: string; label: string }[] }>();
const emit = defineEmits<{ remove: [key: string]; clear: [] }>();
</script>

<template>
  <div
    v-if="chips.length"
    class="ei-chips"
    data-testid="email-inbox-chips"
  >
    <span
      v-for="chip in chips"
      :key="chip.key"
      class="ei-chips__chip"
      :data-testid="`email-inbox-chip-${chip.key}`"
    >
      {{ chip.label }}
      <ion-button
        fill="clear"
        size="small"
        class="ei-chips__remove"
        :data-testid="`email-inbox-chip-${chip.key}-remove`"
        :aria-label="$t('email_inbox.inbox.filters.remove', { filter: chip.label })"
        :title="$t('email_inbox.inbox.filters.remove', { filter: chip.label })"
        @click="emit('remove', chip.key)"
      >
        <HubIcon
          slot="icon-only"
          name="ion:close-circle-outline"
        />
      </ion-button>
    </span>
    <ion-button
      fill="clear"
      size="small"
      class="ei-chips__clear"
      data-testid="email-inbox-chips-clear"
      @click="emit('clear')"
    >
      {{ $t('email_inbox.inbox.filters.clear') }}
    </ion-button>
  </div>
</template>

<style scoped>
.ei-chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.ei-chips__chip {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  min-height: 2.25rem;
  padding: 0 2px 0 12px;
  border-radius: var(--ep-radius-pill);
  background: var(--ep-primary-tint);
  color: var(--ep-primary-text);
  font-size: 0.875rem;
  font-weight: 600;
}
.ei-chips__remove,
.ei-chips__clear {
  min-height: var(--ep-touch-min);
  margin: 0;
}
.ei-chips__remove {
  --color: var(--ep-primary-text);
  min-width: var(--ep-touch-min);
}
</style>
