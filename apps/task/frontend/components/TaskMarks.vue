<script setup lang="ts">
// The head of a task's sheet: its status, its priority and the tags typed for it, one label each, as a list a screen
// reader names «Tags».
import { StatusPill } from '@erplora/ui/components';
import { IonChip } from '@ionic/vue';

import { useT } from '../composables/useT';
import { PRIORITY_TONE, STATUS_TONE } from '../lib/format';
import type { TaskOut } from '../../../../frontend/generated/operation-types/task';
import './task-marks.css';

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
        <ion-chip><span>{{ tag }}</span></ion-chip>
      </li>
    </ul>
  </div>
</template>

