<script setup lang="ts">
// What the assistant proposes on the sheet (INVOICE-F40), highlighted where it would go, with «Accept» and «Undo» by
// their icons, each named after what it proposes.
import { HubIcon } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed } from 'vue';

import { useT } from '../composables/useT';
import './quote-sheet.css';

const props = defineProps<{
  /** What it proposes, for its buttons’ names. */
  name: string;
  /** Its hooks: `<testid>-accept` and `-undo`. */
  testid: string;
}>();

const emit = defineEmits<(event: 'accept' | 'undo') => void>();
const t = useT();
const actions = computed(() => [
  { id: 'accept' as const, icon: 'ion:checkmark-outline', label: t('invoice.sheet.proposal.accept', { name: props.name }) },
  { id: 'undo' as const, icon: 'ion:arrow-undo-outline', label: t('invoice.sheet.proposal.undo', { name: props.name }) },
]);
</script>

<template>
  <div
    class="sheet-proposal"
    :data-testid="testid"
  >
    <div class="sheet-proposal__bar">
      <span class="sheet-proposal__tag">
        <HubIcon
          name="ion:sparkles-outline"
          aria-hidden="true"
        />
        {{ $t('invoice.sheet.proposal.label') }}
      </span>
      <ion-button
        v-for="action in actions"
        :key="action.id"
        fill="clear"
        class="sheet-proposal__action"
        :aria-label="action.label"
        :title="action.label"
        :data-testid="`${testid}-${action.id}`"
        @click="emit(action.id)"
      >
        <HubIcon
          slot="icon-only"
          :name="action.icon"
        />
      </ion-button>
    </div>
    <slot />
  </div>
</template>
