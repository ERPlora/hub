<script setup lang="ts">
// The agent of the business: where it works, how many of its replies were used this month and what it never does.
import { InlineFeedback } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { AppPage } from '@erplora/ui/shell';
import { IonSpinner } from '@ionic/vue';
import { computed, ref } from 'vue';

import AgentAssignments from '../components/AgentAssignments.vue';
import AgentLevel from '../components/AgentLevel.vue';
import AgentMissing from '../components/AgentMissing.vue';
import AgentProhibitions from '../components/AgentProhibitions.vue';
import AgentQuota from '../components/AgentQuota.vue';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const { data: plan, status, refresh, error } = useLive('agent.plan.get', {});

// Another level changes what is left: the month is read again.
const month = ref(0);
const failed = computed(() => readFailed(status.value, error.value, plan.value !== undefined) && !plan.value);
</script>

<template>
  <AppPage
    :title="$t('agent.title')"
    content-layout="detail"
  >
    <InlineFeedback
      v-if="status === 'reconnecting'"
      tone="warning"
      data-testid="agent-reconnecting"
    >
      {{ $t('agent.reconnecting') }}
    </InlineFeedback>
    <p
      v-if="!plan && !failed"
      role="status"
      data-testid="agent-loading"
    >
      <ion-spinner
        name="crescent"
        aria-hidden="true"
      />
      {{ $t('agent.loading') }}
    </p>
    <AgentMissing
      v-else-if="plan && !plan.included"
      :demo="plan.missing === 'demo'"
    />
    <div
      v-else
      class="agent-page"
    >
      <AgentAssignments class="agent-page__where" />
      <div class="agent-page__side">
        <AgentQuota
          :key="month"
          :unread="failed"
          @retry="refresh()"
        />
        <AgentLevel @saved="month++" />
      </div>
      <AgentProhibitions class="agent-page__never" />
    </div>
  </AppPage>
</template>

<style scoped>
.agent-page {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 16px;
}

.agent-page > * {
  flex: 1 1 220px;
  margin: 0;
}

.agent-page > .agent-page__where {
  flex: 3 1 420px;
}

.agent-page__side {
  display: grid;
  gap: 16px;
}

.agent-page__side > * {
  margin: 0;
}

.agent-page > .agent-page__never {
  flex-basis: 100%;
}
</style>
