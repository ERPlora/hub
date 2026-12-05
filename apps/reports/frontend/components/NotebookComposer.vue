<script setup lang="ts">
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonChip, IonInput, IonLabel } from '@ionic/vue';
import { shallowRef } from 'vue';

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

<style scoped>
.notebook-composer {
  padding: 0.5rem 0.75rem 0.75rem;
}

.notebook-composer__suggestions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
  padding-block-end: 0.5rem;
}

.notebook-composer__suggestions ion-chip {
  min-height: 44px;
  margin: 0;
}

.notebook-composer__box {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.notebook-composer__box ion-input {
  flex: 1;
  min-height: 48px;
}

.notebook-composer__box ion-button {
  min-width: 44px;
  min-height: 44px;
  margin: 0;
}
</style>
