<script setup lang="ts">
// Where the agent works (AGENT-F01, F02): the apps that give it work, live, each with a switch saved at once.
import { EmptyState, InlineFeedback, StatusPill } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { HubIcon, useSession } from '@erplora/ui/shell';
import { IonButton, IonSkeletonText, IonToggle } from '@ionic/vue';
import { computed, useId } from 'vue';

import { useBackIfRefused } from '../../../../base/frontend/lib/saved-switch';
import '../../../../base/frontend/settings.css';
import type { AssignmentOut } from '../../../../frontend/generated/operation-types/agent';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const headingId = useId();
const session = useSession();
const { data, status, refresh, error } = useLive('agent.assignment.list', {});
const assigning = useCommand('agent.assignment.assign');
const unassigning = useCommand('agent.assignment.unassign');
const { backIfRefused, repaint } = useBackIfRefused();

const editable = computed(() => session.can('agent.manage'));
const saving = computed(() => assigning.pending.value || unassigning.pending.value);
const refused = computed(() => assigning.error.value ?? unassigning.error.value);
const failed = computed(() => readFailed(status.value, error.value, data.value !== undefined) && !data.value);

async function save(row: AssignmentOut, assigned: boolean): Promise<boolean> {
  assigning.error.value = null;
  unassigning.error.value = null;
  try {
    await (assigned ? assigning : unassigning).run({ app: row.app });
    return true;
  } catch {
    return false;
  }
}
</script>

<template>
  <section
    class="settings-card"
    data-testid="agent-assignments"
    :aria-labelledby="headingId"
    :aria-busy="!data && !failed"
  >
    <h2
      :id="headingId"
      class="settings-card__title"
    >
      {{ $t('agent.where.title') }}
    </h2>
    <InlineFeedback
      v-if="refused"
      tone="danger"
      answers
      data-testid="agent-assignments-refused"
      :heading="$t('agent.refused')"
    >
      {{ refused.message }}
    </InlineFeedback>
    <InlineFeedback
      v-if="failed"
      tone="danger"
      data-testid="agent-assignments-error"
      :heading="$t('agent.where.loadError')"
    >
      <template #actions>
        <ion-button
          size="small"
          fill="outline"
          data-testid="agent-assignments-retry"
          @click="refresh()"
        >
          {{ $t('agent.retry') }}
        </ion-button>
      </template>
    </InlineFeedback>
    <div
      v-else-if="!data"
      data-testid="agent-assignments-loading"
    >
      <ion-skeleton-text
        v-for="line in 2"
        :key="line"
        animated
        class="agent-apps__bone"
      />
    </div>
    <EmptyState
      v-else-if="data.rows.length === 0"
      icon="ion:apps-outline"
      data-testid="agent-assignments-empty"
      :message="$t('agent.where.empty')"
    />
    <ul
      v-else
      class="agent-apps"
    >
      <li
        v-for="row in data.rows"
        :key="row.app"
        class="agent-apps__row"
        :data-testid="`agent-app-${row.app}`"
      >
        <span class="ep-icon-tile"><HubIcon :name="row.icon" /></span>
        <div class="agent-apps__what">
          <p class="agent-apps__name ep-text-words">
            {{ row.name }}
            <StatusPill
              v-if="!row.active"
              size="sm"
              tone="neutral"
              :label="$t('agent.where.off')"
              :data-testid="`agent-app-off-${row.app}`"
            />
          </p>
          <p class="settings-card__note">
            {{ row.work }}
          </p>
        </div>
        <ion-toggle
          :key="repaint"
          :data-testid="`agent-assign-${row.app}`"
          :aria-label="$t('agent.where.switch', { app: row.name })"
          :checked="row.assigned"
          :disabled="!editable || !row.active || saving"
          @ion-change="backIfRefused(save(row, $event.detail.checked))"
        />
      </li>
    </ul>
  </section>
</template>

<style scoped>
.agent-apps {
  list-style: none;
  margin: 0;
  padding: 0;
}

.agent-apps__row {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 48px;
  padding: 12px 0;
}

.agent-apps__row + .agent-apps__row {
  border-top: 1px solid var(--ep-border);
}

.agent-apps__row:last-child {
  padding-bottom: 0;
}

.agent-apps__what {
  flex: 1;
  min-width: 0;
}

.agent-apps__name {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  margin: 0;
  font-weight: 600;
}

.agent-apps__bone {
  height: 40px;
  margin: 8px 0;
}
</style>
