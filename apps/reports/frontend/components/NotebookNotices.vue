<script setup lang="ts">
import { InlineFeedback } from '@erplora/ui/components';
import { IonButton, IonChip, IonLabel } from '@ionic/vue';

import PlanUpgradeLink from '../../../../base/frontend/components/PlanUpgradeLink.vue';
import './notebook.css';

defineProps<{
  /** What no data of the business can answer. */
  cannot: string;
  /** A request answered without a block. */
  missed: string;
  suggestions: readonly string[];
  error: string;
  planUrl: string;
}>();
const emit = defineEmits<{ ask: [text: string]; retry: [] }>();
</script>

<template>
  <InlineFeedback
    v-if="cannot || missed"
    tone="info"
    :heading="cannot || missed"
    :data-testid="cannot ? 'notebook-cannot' : 'notebook-no-block'"
  >
    {{ cannot ? $t('reports.notebook.cannot') : $t('reports.notebook.noBlock') }}
    <div class="notebook-notices__suggestions">
      <ion-chip
        v-for="(suggestion, index) in suggestions"
        :key="suggestion"
        button
        outline
        :data-testid="`notebook-notice-suggestion-${index}`"
        @click="emit('ask', suggestion)"
      >
        <ion-label>{{ suggestion }}</ion-label>
      </ion-chip>
    </div>
    <template
      v-if="!cannot"
      #actions
    >
      <ion-button
        fill="outline"
        data-testid="notebook-turn-retry"
        @click="emit('retry')"
      >
        {{ $t('reports.notebook.retryTurn') }}
      </ion-button>
    </template>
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
