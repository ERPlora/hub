<script setup lang="ts">
// The box to ask: written, dictated with the assistant's microphone or a suggested question. What is dictated lands
// after what was written and is never asked by itself.
import {
  browserVoice,
  DictateButton,
  type DictationProblem,
  InlineFeedback,
  type VoiceEnv,
} from '@erplora/ui/components';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonChip, IonInput, IonLabel } from '@ionic/vue';
import { shallowRef } from 'vue';
import './notebook.css';

const props = withDefaults(
  defineProps<{
    suggestions: readonly string[];
    empty: boolean;
    busy: boolean;
    voice?: VoiceEnv;
  }>(),
  { voice: () => browserVoice() },
);
const emit = defineEmits<{ ask: [text: string] }>();
const question = shallowRef('');
const voiceProblem = shallowRef<DictationProblem | null>(null);

function dictated(words: string): void {
  const before = question.value.trimEnd();
  question.value = before ? `${before} ${words}` : words;
}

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
    <InlineFeedback
      v-if="voiceProblem"
      :tone="voiceProblem === 'failed' ? 'danger' : 'warning'"
      role="alert"
      :heading="$t(`assistant.voice.${voiceProblem}`)"
      data-testid="notebook-voice-problem"
    />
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
      <DictateButton
        testid="notebook-mic"
        :voice="voice"
        :disabled="busy"
        :into="dictated"
        @problem="voiceProblem = $event"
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
