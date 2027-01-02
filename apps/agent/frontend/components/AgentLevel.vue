<script setup lang="ts">
// How much the agent thinks each reply (AGENT-F07), everywhere it works: read live and saved at once.
import { ChoiceButton, ChoiceGroup, InlineFeedback } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { IonButton, IonSkeletonText } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import '../../../../base/frontend/settings.css';
import type { Level } from '../../../../frontend/generated/operation-types/agent';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const LEVELS: Level[] = ['normal', 'deep'];

const emit = defineEmits<{ saved: [] }>();

const session = useSession();
const { data, status, refresh, error: readError } = useLive('agent.settings.get', {});
const { run, error: refused, pending } = useCommand('agent.settings.update');
const chosen = ref<Level>();
watch(data, (saved) => (chosen.value = saved?.level), { immediate: true });

const editable = computed(() => session.can('agent.manage'));
const failed = computed(() => readFailed(status.value, readError.value, data.value !== undefined) && !data.value);

async function choose(level: Level): Promise<void> {
  const before = chosen.value;
  if (level === before) return;
  chosen.value = level;
  try {
    await run({ level });
    emit('saved');
  } catch {
    chosen.value = before;
  }
}
</script>

<template>
  <section
    class="settings-card"
    data-testid="agent-level"
    :aria-label="$t('agent.level.title')"
    :aria-busy="!chosen && !failed"
  >
    <h2 class="settings-card__title">
      {{ $t('agent.level.title') }}
    </h2>
    <InlineFeedback
      v-if="refused"
      tone="danger"
      answers
      data-testid="agent-level-refused"
      :heading="$t('agent.refused')"
    >
      {{ refused.message }}
    </InlineFeedback>
    <InlineFeedback
      v-if="failed"
      tone="danger"
      data-testid="agent-level-error"
      :heading="$t('agent.level.loadError')"
    >
      <template #actions>
        <ion-button
          size="small"
          fill="outline"
          data-testid="agent-level-retry"
          @click="refresh()"
        >
          {{ $t('agent.retry') }}
        </ion-button>
      </template>
    </InlineFeedback>
    <ion-skeleton-text
      v-else-if="!chosen"
      animated
      class="agent-level__bone"
      data-testid="agent-level-loading"
    />
    <ChoiceGroup
      v-else
      :label="$t('agent.level.title')"
    >
      <ChoiceButton
        v-for="level in LEVELS"
        :key="level"
        :pressed="chosen === level"
        :disabled="!editable || pending"
        :data-testid="`agent-level-${level}`"
        @click="choose(level)"
      >
        {{ $t(`agent.level.${level}`) }}
      </ChoiceButton>
      <template #below>
        <p class="settings-card__note">
          {{ $t('agent.level.note') }}
        </p>
      </template>
    </ChoiceGroup>
  </section>
</template>

<style scoped>
.agent-level__bone {
  height: 48px;
}
</style>
