<script setup lang="ts">
// The agent of the business: where it works, how many of its replies were used this month and what it never does.
import { InlineFeedback } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { AppPage } from '@erplora/ui/shell';
import { IonSpinner } from '@ionic/vue';
import { computed } from 'vue';

import AgentAssignments from '../components/AgentAssignments.vue';
import AgentMissing from '../components/AgentMissing.vue';
import AgentProhibitions from '../components/AgentProhibitions.vue';
import AgentQuota from '../components/AgentQuota.vue';

const { data: plan, status, refresh } = useLive('agent.plan.get', {});

const failed = computed(() => status.value === 'error' && !plan.value);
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
      <AgentQuota
        :unread="failed"
        @retry="refresh()"
      />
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

.agent-page > .agent-page__never {
  flex-basis: 100%;
}
</style>
