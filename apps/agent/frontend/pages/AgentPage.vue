<script setup lang="ts">
// The agent of the business: where it works, how many replies its plan includes and what it never does. How many were
// used is erplora.com's to count and is not here.
import { InlineFeedback, StatCard } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { AppPage } from '@erplora/ui/shell';
import { IonSpinner } from '@ionic/vue';
import { computed } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import AgentAssignments from '../components/AgentAssignments.vue';
import AgentMissing from '../components/AgentMissing.vue';
import AgentProhibitions from '../components/AgentProhibitions.vue';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const { locale } = useBaseI18n();
const { data: plan, status, refresh, error } = useLive('agent.plan.get', {});

const failed = computed(() => readFailed(status.value, error.value, plan.value !== undefined) && !plan.value);
const replies = computed(() => plan.value?.replies_per_month ?? null);
const figure = computed(() => (replies.value === null ? null : new Intl.NumberFormat(locale.value).format(replies.value)));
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
      <StatCard
        v-if="failed || figure !== null"
        icon="ion:chatbubbles-outline"
        testid="agent-quota"
        :label="$t('agent.quota.label')"
        :note="$t('agent.quota.note')"
        :value="figure"
        :error="failed"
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
