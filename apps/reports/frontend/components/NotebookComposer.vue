<script setup lang="ts">
// The box to ask: written or a suggested question.
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonChip, IonInput, IonLabel } from '@ionic/vue';
import { shallowRef } from 'vue';
import './notebook.css';

const props = defineProps<{
  suggestions: readonly string[];
  empty: boolean;
  busy: boolean;
}>();
const emit = defineEmits<{ ask: [text: string] }>();
const question = shallowRef('');

function ask(): void {
  const text = question.value.trim();
  if (!text || props.busy) return;
  emit('ask', text);
  question.value = '';
}
</script>

<template>
  <div class="notebook-composer">
    <div
      v-if="empty && suggestions.length"
      class="notebook-composer__suggestions"
      :aria-label="$t('reports.notebook.suggestions')"
    >
      <ion-chip
        v-for="(suggestion, index) in suggestions"
        :key="suggestion"
        button
        outline
        :data-testid="`notebook-suggestion-${index}`"
        @click="emit('ask', suggestion)"
      >
        <HubIcon name="ion:sparkles-outline" />
        <ion-label>{{ suggestion }}</ion-label>
      </ion-chip>
    </div>
    <div class="notebook-composer__box">
      <ion-input
        mode="md"
        fill="outline"
        data-testid="notebook-question"
        :value="question"
        :aria-label="$t('reports.notebook.ask')"
        :placeholder="$t('reports.notebook.ask')"
        :maxlength="500"
        :disabled="busy"
        @ion-input="question = $event.detail.value ?? ''"
        @keyup.enter="ask"
      />
      <ion-button
        fill="solid"
        data-testid="notebook-ask"
        :disabled="busy || !question.trim()"
        :aria-label="$t('reports.notebook.send')"
        :title="$t('reports.notebook.send')"
        @click="ask"
      >
        <HubIcon
          slot="icon-only"
          name="ion:send"
        />
      </ion-button>
    </div>
  </div>
</template>
