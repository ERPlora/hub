<script setup lang="ts">
// The head of a task's sheet: its status, its priority and the tags typed for it, one label each, as a list a screen
// reader names «Tags».
import { StatusPill } from '@erplora/ui/components';
import { IonChip } from '@ionic/vue';

import { useT } from '../composables/useT';
import { PRIORITY_TONE, STATUS_TONE } from '../lib/format';
import type { TaskOut } from '../operations';

defineProps<{ task: Pick<TaskOut, 'status' | 'priority' | 'tags'> }>();

const t = useT();
</script>

<template>
  <div class="task-marks">
    <StatusPill
      :tone="STATUS_TONE[task.status]"
      :label="t(`task.status.${task.status}`)"
    />
    <StatusPill
      :tone="PRIORITY_TONE[task.priority]"
      :dot="false"
      :label="t(`task.priority.${task.priority}`)"
    />
    <ul
      v-if="task.tags.length"
      class="task-marks__tags"
      data-testid="task-sheet-tags"
      :aria-label="t('task.form.tags')"
    >
      <li
        v-for="tag in task.tags"
        :key="tag"
      >
        <ion-chip>{{ tag }}</ion-chip>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.task-marks {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  align-items: center;
  margin-bottom: 8px;
}
.task-marks__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
  margin: 0;
  padding: 0;
  list-style: none;
}
.task-marks__tags li {
  display: flex;
  min-width: 0;
  max-width: 100%;
}
/* At the size of the status and priority beside them: a tag names the task, it does not outweigh its state. */
.task-marks__tags ion-chip {
  min-height: 0;
  max-width: 100%;
  margin: 0;
  padding: 0.15rem 0.6rem;
  font-size: 12px;
  line-height: 1.4;
  overflow-wrap: anywhere;
  cursor: default;
}
</style>
