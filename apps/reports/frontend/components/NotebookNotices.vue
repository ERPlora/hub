<script setup lang="ts">
import { InlineFeedback } from '@erplora/ui/components';
import { IonButton, IonChip, IonLabel } from '@ionic/vue';

import PlanUpgradeLink from '../../../../base/frontend/components/PlanUpgradeLink.vue';

defineProps<{
  cannot: string;
  suggestions: readonly string[];
  error: string;
  planUrl: string;
}>();
const emit = defineEmits<{ ask: [text: string]; retry: [] }>();
</script>

<template>
  <InlineFeedback
    v-if="cannot"
    tone="info"
    :heading="cannot"
    data-testid="notebook-cannot"
  >
    {{ $t('reports.notebook.cannot') }}
    <div class="notebook-notices__suggestions">
      <ion-chip
        v-for="(suggestion, index) in suggestions"
        :key="suggestion"
        button
        outline
        :data-testid="`notebook-cannot-suggestion-${index}`"
        @click="emit('ask', suggestion)"
      >
        <ion-label>{{ suggestion }}</ion-label>
      </ion-chip>
    </div>
  </InlineFeedback>
  <InlineFeedback
    v-else-if="error === 'assistant.quota_exceeded'"
    tone="warning"
    :heading="$t('reports.notebook.quota')"
    data-testid="notebook-quota"
  >
    <template #actions>
      <PlanUpgradeLink
        v-if="planUrl"
        data-testid="notebook-see-plans"
        :url="planUrl"
      >
        {{ $t('reports.notebook.seePlans') }}
      </PlanUpgradeLink>
    </template>
  </InlineFeedback>
  <InlineFeedback
    v-else-if="error"
    tone="danger"
    :heading="$t('reports.notebook.turnFailed')"
    data-testid="notebook-turn-error"
  >
    <template #actions>
      <ion-button
        fill="outline"
        data-testid="notebook-turn-retry"
        @click="emit('retry')"
      >
        {{ $t('reports.notebook.retryTurn') }}
      </ion-button>
    </template>
  </InlineFeedback>
</template>

<style scoped>
.notebook-notices__suggestions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
  margin-block-start: 0.5rem;
}

.notebook-notices__suggestions ion-chip {
  min-height: 44px;
  margin: 0;
}
</style>
